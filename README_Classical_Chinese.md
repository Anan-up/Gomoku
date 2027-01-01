[English](README.md) · [简体中文](README_Simplified_Chinese.md) · 繁體中文 · [下載 v0.2](https://github.com/Anan-up/Gomoku/releases/tag/v0.2)

# 星島五子棋

苦行山執黑，首著天元 H8。君執白，當從何處應之？亦可邀友對坐，共用一屏，黑白迭下。

![星島五子棋桌面畫面](assets/preview.jpg)

## 啟局

| 版本 | 用法 |
| --- | --- |
| [離線版 · Gomoku-v0.2.zip](https://github.com/Anan-up/Gomoku/releases/download/v0.2/Gomoku-v0.2.zip) | 解壓後開啟 `gomoku.html`，棋局、圖景與聲音皆在一檔之中，無須連網。 |
| [Bilibili Toy 版 · Gomoku-Toy-v0.2.zip](https://github.com/Anan-up/Gomoku/releases/download/v0.2/Gomoku-Toy-v0.2.zip) | 直接上傳此壓縮檔，根目錄以 `index.html` 為入口。 |
| 原始碼 | 保留各檔相對位置，開啟 `index.html`。舊入口 `gomoku.html` 亦可用。 |

## 弈法

棋枰縱橫各十五道，落子於空處之交點。橫、直、斜有五子相連者勝，逾五亦勝，無禁手。盤滿而勝負未分，則為和局。

- **人機對弈**　電腦恆執黑，以最高棋力先行。君執白。悔棋則撤己方前一著，黑若已應，亦一併撤之。
- **同屏雙人**　二人輪流落子，黑先白後。每悔一次，撤一著。
- **悔棋**　不限次數，局終亦可悔而再弈。每次成功撤回記一次，局終可見其數。
- **棋譜**　擇一著，便可回看當時局面。退出回看，仍還當前之局。

兩種對弈可於本頁來回切換，各有其局。**重載或關閉頁面，棋局即止。** 本機僅記聲音、壁紙、棋子標記及落子方式等偏好。無排行榜，不上傳成績，亦不儲存棋局。

## 操作

<img align="right" width="235" src="assets/preview-mobile.png" alt="手機半屏畫面">

輕點落子，亦可按住拖曳以察座標，鬆手即下。若恐誤觸，可於選單開啟「二次確認」，再點同處方落子。半屏時可於選單查閱棋譜、換景或調音。

| 鍵 | 用法 |
| --- | --- |
| 方向鍵 | 棋盤取得焦點後移動選點 |
| Enter 或空白鍵 | 落子 |
| U、N | 悔棋、開新局 |
| 回看時按左右鍵 | 前一著、後一著 |
| Esc | 關閉對話框、退出回看或取消選點 |

動態壁紙隨橫豎屏而換，亦可自定方向。另備靜景二十幅，可每分鐘輪換。背景音樂、悔棋聲與終局笑聲皆沿用原版。若初開時無聲，輕點棋盤即可。

<br clear="right">

## Bilibili Toy

以官方 SDK 配合畫面安全區域、螢幕方向及邊看邊玩。影片有聲播放時，棋局暫靜音。宿主支援時，可分享遊戲首頁或產生 QR 碼。雙人對弈共用一台裝置。

## 開發與封裝

原始碼可直接執行。`game.js` 掌對弈與回看，`board.js` 繪棋枰，`wallpaper.js` 管圖景，`toy.js` 連接宿主。`brain.js` 以 Worker 執行 `engine.js`，若受限則分段計算。引擎採迭代加深、Alpha-Beta 剪枝及連續威脅搜尋。時限與裝置效能皆影響搜尋深度，勝負仍須弈之方知。

若欲重製兩種發行檔，安裝 Node.js 後於專案根目錄執行以下命令。

```sh
npm install
npm run build
```

封裝工具使用 JSZip，核對檔案內容與 CRC 後，將兩個壓縮檔寫入 `dist/`。Toy 版於 HTTP(S) 頁面載入官方 SDK，離線版無須連網。

## 授權

[MIT](LICENSE) · Anan-up
