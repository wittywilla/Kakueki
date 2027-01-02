//! The lists that live in the client's JavaScript, copied into data.json by rust/tools/course-data.mjs.
use crate::js::{Json, Map};
use std::{collections::HashSet, sync::LazyLock};

pub struct Data { pub all: Map, pub han: Vec<(u32, u32)>, pub cast: HashSet<String>, pub topics: HashSet<String>, /** Every manga or quest with its endings. */ pub manga: Vec<(String, Json)>, pub quests: Vec<(String, Json)>, pub anime: Vec<(String, Json)>, /** The short scenes at My Station. */ pub station: Vec<String> }
impl Data {
    pub fn part(&self, k: &str) -> Json { self.all.get(k).cloned().unwrap_or(Json::Null) }
}
pub static DATA: LazyLock<Data> = LazyLock::new(|| {
    let all = match Json::parse(include_str!("data.json")) { Ok(Json::Map(m)) => m, _ => Map::default() };
    let texts = |k| all.items(k).iter().map(Json::say).collect(); let pairs = |k| all.items(k).iter().filter_map(|p| match p { Json::List(l) => Some((l.first()?.say(), l.get(1)?.clone())), _ => None }).collect();
    let code = |v: &Json| match v { Json::Num(n) => *n as u32, _ => 0 }; let han = all.items("han").iter().filter_map(|p| match p { Json::List(l) => Some((code(l.first()?), code(l.get(1)?))), _ => None }).collect();
    Data { han, cast: texts("cast"), topics: texts("topics"), manga: pairs("manga"), quests: pairs("quests"), anime: pairs("anime"), station: all.items("station").iter().map(Json::say).collect(), all }
});
