use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::Json;

/// API 錯誤：回傳 `{ "error": "..." }`。
pub enum AppError {
    NotFound(&'static str),
    Db(sqlx::Error),
    /// 內容無法處理（例如 DinoCad json 轉 DXF 失敗）。
    Unprocessable(String),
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
            AppError::Unprocessable(msg) => (StatusCode::UNPROCESSABLE_ENTITY, msg),
        };
        (status, Json(serde_json::json!({ "error": msg }))).into_response()
    }
}

pub type ApiResult<T> = Result<T, AppError>;
