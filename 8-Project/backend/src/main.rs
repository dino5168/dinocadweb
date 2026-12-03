//! DinoCad Web 後端：唯讀讀取 PostgreSQL `dinocad` 資料庫（schema `dinocad`，由 DinoCad 建立與寫入）。
mod api;
mod error;

use std::net::SocketAddr;

use anyhow::Context;
use sqlx::postgres::{PgConnectOptions, PgPoolOptions};
use tower_http::services::{ServeDir, ServeFile};
use tower_http::trace::TraceLayer;

#[tokio::main]
async fn main() -> anyhow::Result<()> {
    dotenvy::dotenv().ok();
    tracing_subscriber::fmt()
        .with_env_filter(tracing_subscriber::EnvFilter::try_from_default_env().unwrap_or_else(|_| "info,sqlx=warn".into()))
        .init();

    let url = std::env::var("DATABASE_URL")
        .or_else(|_| std::env::var("DINOCAD_PG_URL"))
        .context("請設定 DATABASE_URL（見 backend/.env.example）")?;
    let schema = std::env::var("DB_SCHEMA").unwrap_or_else(|_| "dinocad".into());
    let opts: PgConnectOptions = url.parse::<PgConnectOptions>()?
        .application_name("DinoCad Web")
        .options([("search_path", schema.as_str()), ("default_transaction_read_only", "on")]);
    let pool = PgPoolOptions::new().max_connections(8).connect_lazy_with(opts);

    let mut app = api::router().with_state(pool);

    // 正式環境：後端直接提供前端 build 出來的靜態檔（SPA fallback 到 index.html）。
    let dist = std::env::var("STATIC_DIR").unwrap_or_else(|_| "../frontend/dist".into());
    if std::path::Path::new(&dist).join("index.html").exists() {
        let index = ServeFile::new(format!("{dist}/index.html"));
        app = app.fallback_service(ServeDir::new(&dist).not_found_service(index));
        tracing::info!("serving static files from {dist}");
    }
    let app = app.layer(TraceLayer::new_for_http());

    let addr: SocketAddr = std::env::var("BIND").unwrap_or_else(|_| "127.0.0.1:3000".into()).parse()?;
    let listener = tokio::net::TcpListener::bind(addr).await?;
    tracing::info!("listening on http://{addr}");
    axum::serve(listener, app).with_graceful_shutdown(async { tokio::signal::ctrl_c().await.ok(); }).await?;
    Ok(())
}
