// 連線至老師的全班共用伺服器網址（維持不變）
const SERVER_URL = 'https://cfchen58.synology.me:3443'; // 宣告 SERVER_URL 常數[cite: 4]

let waterScene; // 3D 場景實例
let viewSize = 26; // 攝影機視野大小基準值
let latestPlayers = null; // 儲存 MP.on('players') 收到的玩家資料[cite: 4]
let lastMoveSentAt = 0; // 記錄上次呼叫 MP.move 的時間戳記[cite: 4]

// p5.js 初始化：建立畫布、3D 場景並透過 MP 連線共用伺服器[cite: 4]
function setup() { // setup 開始
  const cnv = createCanvas(windowWidth, windowHeight); // 建立 2D 透明覆蓋畫布避免搶占 WebGL
  cnv.style("position", "fixed"); // 固定畫布位置
  cnv.style("top", "0"); // 對齊視窗頂部
  cnv.style("left", "0"); // 對齊視窗左側
  cnv.style("z-index", "1"); // 置於 3D 畫布上方
  cnv.style("pointer-events", "none"); // 讓滑鼠滾輪穿透以控制 viewSize 縮放

  waterScene = new LowPolyWaterScene(this, viewSize); // 實例化 3D 場景
  const avatarId = Math.floor(random(0, 6)); // 隨機挑選角色編號
  waterScene.spawnLocalPlayer(avatarId); // 生成本機玩家角色

  if (typeof MP !== "undefined") { // 確認專案內的 MP 物件已載入[cite: 4]
    MP.connect(SERVER_URL); // 連線至老師的全班共用伺服器[cite: 4]
    MP.on("players", (data) => { // 監聽線上玩家狀態更新[cite: 4]
      latestPlayers = data; // 更新最新線上玩家資料
    }); // 監聽結束
    MP.onMessage((msg) => { // 監聽共用伺服器傳來的自訂訊息[cite: 4]
      console.log("[MP 訊息]", msg); // 在主控台顯示訊息
    }); // 監聽結束
  } // MP 判斷結束
} // setup 結束

// 提供給聊天功能呼叫的輔助函式（使用 MP.chat）[cite: 4]
function sendChatMessage(text) { // 定義 sendChatMessage 函式
  if (typeof MP !== "undefined" && typeof MP.chat === "function") { // 確認 MP.chat 可用[cite: 4]
    MP.chat(text); // 呼叫 MP.chat 發送聊天訊息[cite: 4]
  } // 判斷結束
} // sendChatMessage 函式結束

// 提供給答題系統呼叫的輔助函式（使用 MP.progress）[cite: 4]
function sendQuizProgress(progressData) { // 定義 sendQuizProgress 函式
  if (typeof MP !== "undefined" && typeof MP.progress === "function") { // 確認 MP.progress 可用[cite: 4]
    MP.progress(progressData); // 呼叫 MP.progress 回報答題進度[cite: 4]
  } // 判斷結束
} // sendQuizProgress 函式結束

// 提供給自訂事件呼叫的輔助函式（使用 MP.send）[cite: 4]
function sendCustomEvent(eventName, payload) { // 定義 sendCustomEvent 函式
  if (typeof MP !== "undefined" && typeof MP.send === "function") { // 確認 MP.send 可用[cite: 4]
    MP.send(eventName, payload); // 呼叫 MP.send 傳送自訂資料[cite: 4]
  } // 判斷結束
} // sendCustomEvent 函式結束

// p5.js 每幀繪製迴圈：更新 3D 場景並同步本機位置[cite: 4]
function draw() { // draw 開始
  clear(); // 清除 p5 畫布
  if (!waterScene) return; // 尚未初始化完成則返回
  waterScene.update(latestPlayers); // 更新本機角色、路人／單車與線上玩家

  if (typeof MP !== "undefined" && typeof MP.move === "function" && waterScene.localPlayer && millis() - lastMoveSentAt >= 100) { // 每 0.1 秒回報一次位置
    const p = waterScene.localPlayer; // 取得本機玩家
    MP.move(p.pos.x, p.pos.z, p.facing); // 呼叫 MP.move 同步座標與面向[cite: 4]
    lastMoveSentAt = millis(); // 更新發送時間
  } // 同步判斷結束
} // draw 結束

// 滾輪改變 viewSize 進行縮放
function mouseWheel(event) { // mouseWheel 開始
  viewSize = constrain(viewSize + event.delta * 0.025, 10, 65); // 調整並限制 viewSize
  if (waterScene) waterScene.setViewSize(viewSize); // 套用到攝影機
  return false; // 阻止預設捲動
} // mouseWheel 結束

// 視窗大小改變時同步調整畫布與 3D 場景
function windowResized() { // windowResized 開始
  resizeCanvas(windowWidth, windowHeight); // 調整 p5 畫布寬高
  if (waterScene) waterScene.handleResize(); // 調整 Three.js 攝影機與渲染器
} // windowResized 結束