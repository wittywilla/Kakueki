// Who speaks in which voice. The letter goes with each recorded line, and the number is the voice's style in VOICEVOX. All of these allow any use with a credit.
export const CAST = { n: [2, '四国めたん'], B: [11, '玄野武宏'], T: [8, '春日部つむぎ'], U: [52, '雀松朱司'], C: [53, '麒ヶ島宗麟'], G: [109, '東北イタコ'], P: [16, '九州そら'] };
export const ROLE = { ミケ: undefined, ペン田: 'C', ポンコツ3号: 'P', マイマイ: 'T', ミミ: 'G', くまだ: 'C', 店員: 'T', 店長: 'U', 駅長: 'C', 作業員: 'T', 担当者: 'C', 冷蔵庫: 'P', 男: 'B', 金貸し: 'U', 駅員: 'B', 車掌: 'C', おばあさん: 'G', 子供: 'T', アナウンス: 'P', ハル: 'B', メイ: 'T', 部長: 'U', 編集者: 'C', 電話: 'P', お巡りさん: 'U', 郵便局員: 'T', 受付: 'T', 先生: 'G', 薬剤師: 'P', 店主: 'U', 佐藤: 'B', 鈴木: 'T', 隣の人: 'G', 大家さん: 'C', ケン: 'U', 旅行者: 'U', おじいさん: 'C', 医者: 'U', 運転手: 'C', 美容師: 'P', 司書: 'P', 係の人: 'B', お客さん: 'G', 係員: 'P', 石像: 'C', 声: 'C', レジ: 'P', ロボット: 'P', 悪魔: 'C' };
export const CREDITS = Object.values(CAST).map(([, name]) => 'VOICEVOX:' + name).join(', ');
// One voice for each character, in every story, manga, anime and game. Keyed by the English name an anime cast list uses.
export const ALWAYS = { Mike: 'n', Haru: 'B', Mei: 'T', Ken: 'U', Grandma: 'G', Mimi: 'G', Maimai: 'T', Kumada: 'C', Penda: 'C', 'Ponkotsu No. 3': 'P' };
// The voices that suit each figure, by how it looks. A figure that isn't here can have any.
const HIGH = ['n', 'T', 'G', 'P'], LOW = ['B', 'U', 'C'];
export const SUITS = { mei: HIGH, gran: HIGH, mimi: HIGH, attendant: HIGH, clerk: LOW, haru: LOW, ken: LOW, jii: LOW, boss: LOW, kumada: LOW, penda: LOW };
