use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;

/// API 錯誤：回傳 `{ "error": "..." }`。
pub enum AppError {
    NotFound(&'static str),
    Db(sqlx::Error),
}

impl From<sqlx::Error> for AppError {
    fn from(e: sqlx::Error) -> Self {
        AppError::Db(e)
    }
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, msg) = match self {
            AppError::NotFound(what) => (StatusCode::NOT_FOUND, format!("{what} 不存在")),
            AppError::Db(e) => {
                tracing::error!("db: {e}");
                (StatusCode::SERVICE_UNAVAILABLE, format!("資料庫錯誤：{e}"))
            }
        };
        (status, Json(serde_json::json!({ "error": msg }))).into_response()
    }
}

pub type ApiResult<T> = Result<T, AppError>;
