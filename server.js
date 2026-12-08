// 引入 Node.js 內建的 path 模組以處理檔案路徑
const path = require("path"); // 載入 path 模組
// 引入 Node.js 內建的 http 模組以建立 HTTP 伺服器
const http = require("http"); // 載入 http 模組
// 引入 express 框架來提供靜態網頁服務
const express = require("express"); // 載入 express 模組
// 引入 socket.io 的 Server 類別以處理即時雙向連線
const { Server } = require("socket.io"); // 載入 socket.io 模組

// 建立 Express 應用程式實例
const app = express(); // 初始化 express
// 使用 Express 應用程式建立原生 HTTP 伺服器
const server = http.createServer(app); // 建立 HTTP 伺服器

// 從環境變數讀取埠號 PORT，若未設定則預設為 3000
const PORT = Number(process.env.PORT) || 3000; // 設定伺服器監聽埠號
// 從環境變數讀取老師重置密碼 TEACHER_KEY，若未設定則給預設提示密碼
const TEACHER_KEY = process.env.TEACHER_KEY || "teacher1234"; // 設定老師重置密碼
// 從環境變數讀取允許跨網域連線的來源網址
const ALLOW_ORIGIN = process.env.ALLOW_ORIGIN || "*"; // 設定 CORS 允許來源

// 設定 Socket.IO 的跨網域（CORS）允許來源清單
const corsOrigin = ALLOW_ORIGIN === "*" // 判斷是否允許所有來源
  ? "*" // 若為星號則允許任意來源
  : ALLOW_ORIGIN.split(",").map((url) => url.trim()).filter(Boolean); // 多個網址則以逗號分隔並去除空白

// 初始化 Socket.IO 伺服器並套用 CORS 設定
const io = new Server(server, { // 建立 Socket.IO 實例
  cors: { // 設定跨網域資源共享選項
    origin: corsOrigin, // 套用允許連線的網域
    methods: ["GET", "POST"] // 允許的 HTTP 請求方法
  } // 結束 cors 設定
}); // 結束 Socket.IO 初始化

// 設定 Express 提供 public 資料夾裡的靜態網頁檔案
app.use(express.static(path.join(__dirname, "public"))); // 掛載 public 靜態資源目錄

// 記錄當前遊戲回合開始的伺服器時間戳記（毫秒）
let roundStartTime = Date.now(); // 初始化本局開始時間
// 用 Map 在記憶體中儲存所有線上玩家的狀態
const players = new Map(); // 建立玩家狀態儲存表
// 用陣列在記憶體中儲存已完成六題的排行榜名單
let leaderboard = []; // 初始化記憶體排行榜陣列

// 輔助函式：檢查數值是否為合法有限數字並限制在指定範圍內
function clampNumber(value, min, max, fallback = 0) { // 定義數值檢查與範圍限制函式
  const num = Number(value); // 嘗試將輸入轉換為數字
  if (!Number.isFinite(num)) { // 檢查是否為 NaN 或無限大
    return fallback; // 若不合法則回傳預設安全值
  } // 結束數字有效性判斷
  return Math.min(max, Math.max(min, num)); // 將數值限制在 min 與 max 之間
} // 結束 clampNumber 函式

// 輔助函式：檢查並清理玩家暱稱，確保為字串且最多 12 個字
function sanitizeNickname(rawName, fallbackId) { // 定義暱稱清理函式
  if (typeof rawName !== "string") { // 檢查輸入是否為字串型別
    return `玩家_${fallbackId.slice(0, 4)}`; // 若非字串則給予預設暱稱
  } // 結束型別判斷
  const trimmed = rawName.trim().replace(/[\r\n\t]/g, ""); // 去除前後空白與換行控制字元
  if (trimmed.length === 0) { // 檢查去除空白後是否為空字串
    return `玩家_${fallbackId.slice(0, 4)}`; // 若為空字串則給予預設暱稱
  } // 結束空字串判斷
  return Array.from(trimmed).slice(0, 12).join(""); // 以字元陣列安全截取最多 12 個字
} // 結束 sanitizeNickname 函式

// 輔助函式：重新排序排行榜並將最新排行榜廣播給所有連線玩家
function sortAndBroadcastRank() { // 定義排序並廣播排行榜函式
  leaderboard.sort((a, b) => { // 依據規則排序已完成六題的玩家
    if (b.firstTryCorrect !== a.firstTryCorrect) { // 優先比較第一次就答對的題數
      return b.firstTryCorrect - a.firstTryCorrect; // 由高到低排序
    } // 結束第一次答對題數比較
    if (a.finishedAt !== b.finishedAt) { // 其次比較伺服器記錄的完成時間點
      return a.finishedAt - b.finishedAt; // 由早到晚排序
    } // 結束完成時間點比較
    return a.elapsedMs - b.elapsedMs; // 最後比較總用時毫秒數
  }); // 結束排序比較函式

  const rankedList = leaderboard.map((entry, index) => ({ // 轉換成帶有名次的排行榜陣列
    rank: index + 1, // 計算名次
    id: entry.id, // 玩家連線 ID
    nickname: entry.nickname, // 玩家暱稱
    avatarId: entry.avatarId, // 玩家角色編號
    correctCount: entry.correctCount, // 答對總題數
    firstTryCorrect: entry.firstTryCorrect, // 第一次就答對的題數
    finishOrder: entry.finishOrder, // 伺服器記錄的完成順序
    elapsedMs: entry.elapsedMs, // 從開始到全對的伺服器用時（毫秒）
    elapsedSec: Number((entry.elapsedMs / 1000).toFixed(2)) // 換算成秒數
  })); // 結束排行榜資料整理

  io.emit("rank", rankedList); // 廣播最新排行榜
} // 結束 sortAndBroadcastRank 函式

// 監聽客戶端建立 Socket.IO 連線事件
io.on("connection", (socket) => { // 當有新玩家連線時觸發
  console.log(`[連線] 玩家已連線：${socket.id}`); // 印出連線訊息
  sortAndBroadcastRank(); // 同步現有排行榜給新連線者

  // 1. 監聽玩家發送 join（暱稱、角色編號）加入遊戲
  socket.on("join", (payload = {}) => { // 處理 join 事件
    if (!payload || typeof payload !== "object") { // 檢查傳入資料是否為物件
      return; // 若資料格式錯誤則忽略
    } // 結束格式檢查

    const nickname = sanitizeNickname(payload.nickname, socket.id); // 檢查並限制暱稱最多 12 個字
    const avatarId = Math.floor(clampNumber(payload.avatarId, 0, 20, 0)); // 檢查角色編號範圍

    const playerData = { // 組合玩家資料
      id: socket.id, // 儲存玩家 Socket ID
      nickname, // 儲存合法暱稱
      avatarId, // 儲存合法角色編號
      x: 0, // 初始 X 座標為 0
      z: 0, // 初始 Z 座標為 0
      facing: 0, // 初始面向角度為 0
      correctCount: 0, // 初始答對題數為 0
      firstTryCorrect: 0, // 初始第一次答對題數為 0
      joinedAt: Date.now(), // 用伺服器時間記錄加入時間
      finished: false // 標記尚未完成全部六題
    }; // 結束玩家資料物件

    players.set(socket.id, playerData); // 將玩家存入記憶體 Map 中
    socket.emit("joined", { id: socket.id, roundStartTime, player: playerData }); // 回傳加入成功確認
    console.log(`[加入] ${nickname} (角色 ${avatarId}) 加入遊戲`); // 印出玩家加入紀錄
  }); // 結束 join 事件處理

  // 2. 監聽玩家發送 move（x、z、面向）更新位置
  socket.on("move", (payload = {}) => { // 處理 move 事件
    const player = players.get(socket.id); // 從記憶體取得該玩家資料
    if (!player || !payload || typeof payload !== "object") { // 若玩家尚未 join 或資料無效則忽略
      return; // 中斷處理
    } // 結束檢查

    player.x = clampNumber(payload.x, -200, 200, player.x); // 驗證並更新 X 座標
    player.z = clampNumber(payload.z, -200, 200, player.z); // 驗證並更新 Z 座標
    player.facing = clampNumber(payload.facing, -360, 360, player.facing); // 驗證並更新面向數值
  }); // 結束 move 事件處理

  // 3. 監聽玩家發送 progress（答對題數、第一次就答對題數）
  socket.on("progress", (payload = {}) => { // 處理 progress 事件
    const player = players.get(socket.id); // 取得記憶體中的玩家資料
    if (!player || !payload || typeof payload !== "object") { // 若玩家未加入或資料無效則忽略
      return; // 中斷處理
    } // 結束檢查

    const correctCount = Math.floor(clampNumber(payload.correctCount, 0, 6, 0)); // 限制答對題數介於 0 到 6
    const firstTryCorrect = Math.floor(clampNumber(payload.firstTryCorrect, 0, correctCount, 0)); // 限制第一次答對題數

    player.correctCount = correctCount; // 更新玩家目前答對題數
    player.firstTryCorrect = firstTryCorrect; // 更新玩家第一次就答對題數

    if (correctCount === 6) { // 當玩家答對滿 6 題時
      const existingIndex = leaderboard.findIndex((item) => item.id === socket.id); // 檢查是否已在排行榜
      if (existingIndex === -1) { // 若尚未上榜
        const serverNow = Date.now(); // 取得伺服器當前時間戳記
        const elapsedMs = Math.max(0, serverNow - player.joinedAt); // 計算伺服器用時
        const finishOrder = leaderboard.length + 1; // 計算完成順序
        player.finished = true; // 標記已完成六題

        leaderboard.push({ // 新增排行榜項目
          id: socket.id, // 玩家 ID
          nickname: player.nickname, // 玩家暱稱
          avatarId: player.avatarId, // 玩家角色編號
          correctCount: 6, // 答對題數固定為 6
          firstTryCorrect, // 第一次就答對題數
          finishOrder, // 伺服器記錄的完成順序
          finishedAt: serverNow, // 伺服器完成時間戳記
          elapsedMs // 伺服器計算的總用時
        }); // 結束新增排行榜項目

        sortAndBroadcastRank(); // 廣播最新排行榜
      } else { // 若已在榜上但更新了分數資訊
        const record = leaderboard[existingIndex]; // 取得既有紀錄
        if (record.firstTryCorrect !== firstTryCorrect || record.nickname !== player.nickname) { // 檢查是否有變化
          record.firstTryCorrect = firstTryCorrect; // 更新第一次答對題數
          record.nickname = player.nickname; // 同步暱稱
          sortAndBroadcastRank(); // 廣播最新排行榜
        } // 結束變化檢查
      } // 結束是否已上榜判斷
    } // 結束六題全對判斷
  }); // 結束 progress 事件處理

  // 4. 監聽老師發送 reset 並附上密碼清空開新一局
  socket.on("reset", (payload = {}) => { // 處理 reset 事件
    const password = payload && typeof payload.password === "string" ? payload.password : ""; // 取得密碼字串
    if (password !== TEACHER_KEY) { // 比對是否與環境變數 TEACHER_KEY 一致
      socket.emit("resetResult", { ok: false, message: "密碼錯誤，無法重置遊戲" }); // 回傳密碼錯誤訊息
      return; // 拒絕執行清空操作
    } // 結束密碼驗證

    leaderboard = []; // 清空記憶體中的排行榜陣列
    roundStartTime = Date.now(); // 重設新一局的伺服器開始時間

    for (const player of players.values()) { // 重置所有線上玩家狀態
      player.correctCount = 0; // 答對題數歸零
      player.firstTryCorrect = 0; // 第一次答對題數歸零
      player.finished = false; // 完成狀態重設為未完成
      player.joinedAt = roundStartTime; // 以新一局開始時間重新計算用時
    } // 結束重置迴圈

    socket.emit("resetResult", { ok: true, message: "已清空排行榜並開啟新一局" }); // 回傳重置成功給老師端
    io.emit("gameReset", { roundStartTime }); // 廣播新一局開始通知給所有玩家
    sortAndBroadcastRank(); // 廣播最新的空排行榜
    console.log(`[重置] 老師已驗證密碼並開啟新一局`); // 印出重置紀錄
  }); // 結束 reset 事件處理

  // 5. 監聽玩家斷線事件並清理記憶體資料
  socket.on("disconnect", () => { // 當玩家斷開連線時觸發
    const existed = players.delete(socket.id); // 從線上玩家 Map 中移除
    if (existed) { // 若原本在遊戲中
      console.log(`[離線] 玩家已離開：${socket.id}`); // 印出離開訊息
    } // 結束離線判斷
  }); // 結束 disconnect 事件處理
}); // 結束 io.on("connection") 監聽

// 每 0.1 秒（100 毫秒）定時把所有玩家的位置資訊廣播給大家
setInterval(() => { // 設定 100 毫秒執行一次的定時器
  if (players.size === 0) { // 若目前沒有任何線上玩家
    return; // 略過本次廣播
  } // 結束空房間檢查

  const allPositions = Array.from(players.values()).map((p) => ({ // 整理所有線上玩家位置陣列
    id: p.id, // 玩家 ID
    nickname: p.nickname, // 玩家暱稱
    avatarId: p.avatarId, // 角色編號
    x: p.x, // X 座標
    z: p.z, // Z 座標
    facing: p.facing, // 面向角度
    correctCount: p.correctCount // 目前答對題數
  })); // 結束位置陣列轉換

  io.emit("playersPosition", allPositions); // 發送 playersPosition 事件給全體客戶端
}, 100); // 間隔時間設為 100 毫秒

// 啟動 HTTP 與 Socket.IO 伺服器並監聽指定埠號
server.listen(PORT, () => { // 開始監聽連線請求
  console.log(`多人遊戲伺服器已啟動：http://localhost:${PORT}`); // 顯示伺服器啟動位址
  console.log(`允許跨網域來源 (ALLOW_ORIGIN)：${ALLOW_ORIGIN}`); // 顯示 CORS 設定
}); // 結束 server.listen