//! REST API（全部唯讀）。資料表定義見 DinoCad：`crates/dinocad-db/sql/*.sql`。
use axum::body::Body;
use axum::extract::{Path, Query, State};
use axum::http::{header, HeaderMap, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgPool};

use crate::error::{ApiResult, AppError};

pub fn router() -> Router<PgPool> {
    Router::new()
        .route("/api/health", get(health))
        .route("/api/projects", get(projects))
        .route("/api/projects/{id}/drawings", get(project_drawings))
        .route("/api/drawings/{id}", get(drawing))
        .route("/api/drawings/{id}/revs/{rev}/content", get(content))
        .route("/api/drawings/{id}/revs/{rev}/thumbnail", get(thumbnail))
}

#[derive(Serialize)]
struct Health {
    ok: bool,
    server: String,
    schema_version: Option<i32>,
}

async fn health(State(db): State<PgPool>) -> ApiResult<Json<Health>> {
    let server: String = sqlx::query_scalar("SHOW server_version").fetch_one(&db).await?;
    let schema_version: Option<i32> = sqlx::query_scalar("SELECT max(version) FROM schema_version").fetch_one(&db).await?;
    Ok(Json(Health { ok: true, server, schema_version }))
}

#[derive(Serialize, FromRow)]
struct Project {
    id: i64,
    code: String,
    name: String,
    customer: Option<String>,
    description: Option<String>,
    status: i16,
    updated_at: DateTime<Utc>,
    drawing_count: i64,
}

async fn projects(State(db): State<PgPool>) -> ApiResult<Json<Vec<Project>>> {
    let rows = sqlx::query_as::<_, Project>(
        "SELECT p.id, p.code, p.name, p.customer, p.description, p.status, p.updated_at,
                count(d.id) AS drawing_count
         FROM project p LEFT JOIN drawing d ON d.project_id = p.id
         GROUP BY p.id ORDER BY p.status, p.code",
    )
    .fetch_all(&db)
    .await?;
    Ok(Json(rows))
}

#[derive(Serialize, FromRow)]
struct DrawingItem {
    id: i64,
    project_id: i64,
    name: String,
    drawing_no: Option<String>,
    note: Option<String>,
    file_type: String,
    current_rev: i32,
    updated_at: DateTime<Utc>,
    updated_by: String,
    size_raw: Option<i64>,
    has_thumbnail: bool,
}

const DRAWING_SELECT: &str = "SELECT d.id, d.project_id, d.name, d.drawing_no, d.note, ft.code AS file_type,
        d.current_rev, d.updated_at, d.updated_by, b.size_raw, (b.thumbnail IS NOT NULL) AS has_thumbnail
     FROM drawing d
     JOIN file_type ft ON ft.id = d.file_type_id
     LEFT JOIN drawing_blob b ON b.drawing_id = d.id AND b.rev = d.current_rev";

async fn project_drawings(State(db): State<PgPool>, Path(id): Path<i64>) -> ApiResult<Json<Vec<DrawingItem>>> {
    let rows = sqlx::query_as::<_, DrawingItem>(&format!("{DRAWING_SELECT} WHERE d.project_id = $1 ORDER BY d.name"))
        .bind(id)
        .fetch_all(&db)
        .await?;
    Ok(Json(rows))
}

#[derive(Serialize, FromRow)]
struct Revision {
    rev: i32,
    encoding: i16,
    size_raw: i64,
    size_stored: i64,
    sha256: String,
    created_at: DateTime<Utc>,
    created_by: String,
    has_thumbnail: bool,
}

#[derive(Serialize)]
struct DrawingDetail {
    #[serde(flatten)]
    drawing: DrawingItem,
    revisions: Vec<Revision>,
}

async fn drawing(State(db): State<PgPool>, Path(id): Path<i64>) -> ApiResult<Json<DrawingDetail>> {
    let drawing = sqlx::query_as::<_, DrawingItem>(&format!("{DRAWING_SELECT} WHERE d.id = $1"))
        .bind(id)
        .fetch_optional(&db)
        .await?
        .ok_or(AppError::NotFound("圖檔"))?;
    let revisions = sqlx::query_as::<_, Revision>(
        "SELECT rev, encoding, size_raw, size_stored, encode(sha256, 'hex') AS sha256, created_at, created_by,
                (thumbnail IS NOT NULL) AS has_thumbnail
         FROM drawing_blob WHERE drawing_id = $1 ORDER BY rev DESC",
    )
    .bind(id)
    .fetch_all(&db)
    .await?;
    Ok(Json(DrawingDetail { drawing, revisions }))
}

#[derive(Deserialize)]
struct ContentQuery {
    /// 有值時以附件下載（Content-Disposition: attachment）。
    download: Option<u8>,
}

#[derive(FromRow)]
struct Blob {
    name: String,
    ext: Option<String>,
    mime: Option<String>,
    encoding: i16,
    sha256: String,
    data: Vec<u8>,
}

/// 圖檔內容。DinoCad 存的是 gzip（encoding=1）：原樣送出並標 `Content-Encoding: gzip`，由瀏覽器解壓，伺服器不用解壓縮。
async fn content(
    State(db): State<PgPool>,
    Path((id, rev)): Path<(i64, i32)>,
    Query(q): Query<ContentQuery>,
    headers: HeaderMap,
) -> ApiResult<Response> {
    let etag_of = |sha: &str| format!("\"{sha}\"");
    let blob = sqlx::query_as::<_, Blob>(
        "SELECT d.name, ft.extensions[1] AS ext, ft.mime, b.encoding, encode(b.sha256, 'hex') AS sha256, b.data
         FROM drawing_blob b JOIN drawing d ON d.id = b.drawing_id JOIN file_type ft ON ft.id = d.file_type_id
         WHERE b.drawing_id = $1 AND b.rev = $2",
    )
    .bind(id)
    .bind(rev)
    .fetch_optional(&db)
    .await?
    .ok_or(AppError::NotFound("版本"))?;

    let etag = etag_of(&blob.sha256);
    if headers.get(header::IF_NONE_MATCH).and_then(|v| v.to_str().ok()) == Some(etag.as_str()) {
        return Ok(StatusCode::NOT_MODIFIED.into_response());
    }
    let mut res = Response::new(Body::from(blob.data));
    let h = res.headers_mut();
    h.insert(header::CONTENT_TYPE, header_value(blob.mime.as_deref().unwrap_or("application/octet-stream")));
    if blob.encoding == 1 {
        h.insert(header::CONTENT_ENCODING, HeaderValue::from_static("gzip"));
    }
    h.insert(header::ETAG, header_value(&etag));
    // 某版本的內容不會再改變。
    h.insert(header::CACHE_CONTROL, HeaderValue::from_static("private, max-age=31536000, immutable"));
    if q.download.is_some() {
        // DinoCad 存的名稱不含副檔名 → 依檔案類型補上。
        let ext = blob.ext.as_deref().unwrap_or("");
        let file = if blob.name.to_lowercase().ends_with(ext) { blob.name.clone() } else { format!("{}{ext}", blob.name) };
        let cd = format!("attachment; filename=\"download{ext}\"; filename*=UTF-8''{}", percent_encode(&file));
        h.insert(header::CONTENT_DISPOSITION, header_value(&cd));
    }
    Ok(res)
}

async fn thumbnail(State(db): State<PgPool>, Path((id, rev)): Path<(i64, i32)>) -> ApiResult<Response> {
    let png: Option<Vec<u8>> =
        sqlx::query_scalar("SELECT thumbnail FROM drawing_blob WHERE drawing_id = $1 AND rev = $2")
            .bind(id)
            .bind(rev)
            .fetch_optional(&db)
            .await?
            .flatten();
    let png = png.ok_or(AppError::NotFound("縮圖"))?;
    Ok((
        [
            (header::CONTENT_TYPE, HeaderValue::from_static("image/png")),
            (header::CACHE_CONTROL, HeaderValue::from_static("private, max-age=31536000, immutable")),
        ],
        png,
    )
        .into_response())
}

fn header_value(s: &str) -> HeaderValue {
    HeaderValue::from_str(s).unwrap_or_else(|_| HeaderValue::from_static("application/octet-stream"))
}

/// RFC 5987 檔名編碼（中文檔名下載用）。
fn percent_encode(s: &str) -> String {
    s.bytes()
        .map(|b| match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'.' | b'_' | b'~' => (b as char).to_string(),
            _ => format!("%{b:02X}"),
        })
        .collect()
}
