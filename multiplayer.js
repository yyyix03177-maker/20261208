// 定義多人連線管理類別，負責與 Node.js Socket.IO 伺服器雙向通訊
class MultiplayerManager { // 宣告 MultiplayerManager 類別開始
  // 建構函式，接收伺服器網址（若網頁由同一伺服器提供，留空即可自動連線）
  constructor(serverUrl = "") { // 初始化多人連線管理器
    this.serverUrl = serverUrl; // 儲存伺服器連線網址
    this.socket = null; // 儲存 Socket.IO 客戶端連線實例
    this.myId = null; // 儲存本機玩家在伺服器上的 Socket ID
    this.isJoined = false; // 標記本機玩家是否已成功送出 join 加入遊戲
    this.remotePlayers = new Map(); // 儲存所有線上玩家最新位置狀態的 Map
    this.leaderboard = []; // 儲存伺服器廣播的最新排行榜陣列
    this.onRankUpdate = null; // 外部可綁定的排行榜更新回呼函式
    this.onResetNotice = null; // 外部可綁定的老師重置新一局回呼函式
    this.onResetResult = null; // 外部可綁定的老師重置密碼驗證結果回呼函式
  } // 建構函式結束

  // 建立與伺服器的 Socket.IO 連線並註冊所有監聽事件
  connect() { // 定義連線方法
    if (typeof io === "undefined") { // 檢查網頁是否已正確載入 socket.io 客戶端函式庫
      console.error("找不到 socket.io，請確認 index.html 已引入 socket.io.js"); // 印出錯誤提示
      return; // 中斷連線流程
    } // 結束函式庫檢查

    this.socket = this.serverUrl ? io(this.serverUrl) : io(); // 建立 Socket.IO 連線

    // 監聽連線成功事件
    this.socket.on("connect", () => { // 當成功連上伺服器時觸發
      this.myId = this.socket.id; // 記錄伺服器分配給自己的唯一 ID
      console.log("[連線成功] 我的玩家 ID：", this.myId); // 在主控台顯示連線 ID
    }); // 結束 connect 監聽

    // 監聽伺服器回傳的 joined 加入成功確認事件
    this.socket.on("joined", (data) => { // 當伺服器確認加入後觸發
      this.myId = data.id; // 同步確認本機玩家 ID
      this.isJoined = true; // 將已加入狀態設為 true
      console.log("[已加入遊戲] 玩家資料：", data.player); // 顯示加入成功的玩家資訊
    }); // 結束 joined 監聽

    // 監聽伺服器每 0.1 秒廣播的全體玩家位置事件 playersPosition
    this.socket.on("playersPosition", (allPlayers) => { // 接收所有線上玩家的最新座標陣列
      const activeIds = new Set(); // 建立集合記錄本輪仍在線上的玩家 ID
      allPlayers.forEach((p) => { // 逐一走訪伺服器傳來的每位玩家資料
        activeIds.add(p.id); // 將該玩家 ID 加入在線集合
        if (p.id !== this.myId) { // 排除本機玩家自己，只同步其他線上玩家
          this.remotePlayers.set(p.id, p); // 更新或寫入其他玩家的最新座標與面向
        } // 結束本機玩家排除判斷
      }); // 結束玩家陣列走訪

      for (const existingId of this.remotePlayers.keys()) { // 走訪目前快取的玩家 ID
        if (!activeIds.has(existingId)) { // 若該 ID 不在伺服器最新名單中
          this.remotePlayers.delete(existingId); // 從快取 Map 中刪除該離線玩家
        } // 結束離線檢查
      } // 結束清理迴圈
    }); // 結束 playersPosition 監聽

    // 監聽伺服器廣播的排行榜更新事件 rank
    this.socket.on("rank", (rankedList) => { // 當排行榜有變化時觸發
      this.leaderboard = rankedList || []; // 更新本地儲存的排行榜陣列
      if (typeof this.onRankUpdate === "function") { // 若外部有註冊排行榜 UI 更新函式
        this.onRankUpdate(this.leaderboard); // 呼叫外部回呼函式刷新畫面上的排行榜
      } // 結束回呼判斷
    }); // 結束 rank 監聽

    // 監聽老師重設開新一局的廣播事件 gameReset
    this.socket.on("gameReset", (info) => { // 當老師成功重置遊戲時觸發
      if (typeof this.onResetNotice === "function") { // 若外部有綁定重置處理函式
        this.onResetNotice(info); // 通知遊戲前端清空本地答題進度
      } // 結束回呼判斷
    }); // 結束 gameReset 監聽

    // 監聽老師送出 reset 後的驗證結果事件 resetResult
    this.socket.on("resetResult", (res) => { // 接收密碼驗證成功或失敗訊息
      if (typeof this.onResetResult === "function") { // 若外部有綁定結果顯示函式
        this.onResetResult(res); // 將結果傳給前端顯示提示
      } // 結束回呼判斷
    }); // 結束 resetResult 監聽
  } // connect 方法結束

  // 發送 join 事件讓本機玩家加入遊戲
  joinGame(nickname, avatarId = 0) { // 定義加入遊戲方法
    if (!this.socket) return; // 若尚未建立連線則不執行
    this.socket.emit("join", { nickname, avatarId }); // 向伺服器發送 join 事件與資料
  } // joinGame 方法結束

  // 發送 move 事件更新本機玩家的 3D 座標與面向角度
  sendMove(x, z, facing) { // 定義發送移動位置方法
    if (!this.socket || !this.isJoined) return; // 必須已連線且已加入遊戲才發送
    this.socket.emit("move", { x, z, facing }); // 向伺服器發送目前 X、Z 座標與面向
  } // sendMove 方法結束

  // 發送 progress 事件更新本機玩家的答對題數與第一次就答對題數
  sendProgress(correctCount, firstTryCorrect) { // 定義發送答題進度方法
    if (!this.socket || !this.isJoined) return; // 必須已連線且已加入遊戲才發送
    this.socket.emit("progress", { correctCount, firstTryCorrect }); // 向伺服器回報答題進度
  } // sendProgress 方法結束

  // 老師端發送 reset 事件並附上密碼以清空排行榜開新一局
  sendTeacherReset(password) { // 定義老師重置方法
    if (!this.socket) return; // 若尚未連線則不執行
    this.socket.emit("reset", { password }); // 向伺服器發送 reset 事件與密碼
  } // sendTeacherReset 方法結束
} // MultiplayerManager 類別結束