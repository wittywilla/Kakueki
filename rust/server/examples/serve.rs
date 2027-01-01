//! Runs the library by itself: cargo run --example serve -- <project folder> <data folder> [port]
use kakueki_server::{Config, Server, http::serve};
use std::{env, path::PathBuf, sync::Arc};

#[tokio::main(flavor = "multi_thread")]
async fn main() -> Result<(), kakueki_server::AnyError> {
    let a: Vec<String> = env::args().skip(1).collect(); let [root, data, ..] = &a[..] else { return Err("Give a project folder and a data folder.".into()) }; let root = PathBuf::from(root);
    let server = Server::open(Config { client: root.join("client"), course: root.join("rust/build/course"), strokes: root.join("third_party/kanjivg/strokes.json"), data: data.into(), voice: env::var_os("KAKUEKI_VOICE").map(PathBuf::from).into_iter().collect(), desktop: true, isolated: true })?;
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", a.get(2).map_or(Ok(0), |p| p.parse())?)).await?;
    println!("Kakueki is running at http://{}  ({} items, {} recorded lines)", listener.local_addr()?, server.items(), server.voice_clips()); serve(listener, Arc::new(server)).await
}
