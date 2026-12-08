// 定義低多邊形水上平台、橋樑、樹／長椅／路燈、路人單車與線上玩家 3D 場景類別
class LowPolyWaterScene { // 宣告 LowPolyWaterScene 類別開始
  // 建構函式：接收 p5 實例與初始 viewSize
  constructor(p5Instance, initialViewSize = 26) { // 初始化類別屬性
    this.p = p5Instance; // 儲存 p5 實例參考
    this.viewSize = initialViewSize; // 儲存視野大小基準值 viewSize
    this.baseDistance = 42; // 儲存攝影機基準距離
    this.scene = new THREE.Scene(); // 建立 Three.js 3D 場景
    this.scene.background = new THREE.Color(0xcceeff); // 設定淡藍色天空背景
    this.scene.fog = new THREE.FogExp2(0xcceeff, 0.008); // 加入淡藍色指數霧氣
    this.clock = new THREE.Clock(); // 建立計時器計算每幀時間差 delta
    this.agents = []; // 儲存步行與騎腳踏車路人陣列
    this.remoteMeshes = new Map(); // 儲存其他線上玩家 3D 模型（以玩家 id 為鍵）
    this.localPlayer = null; // 儲存本機玩家 3D 模型與位置狀態
    this.avatarColors = [0xff595e, 0xffca3a, 0x8ac926, 0x1982c4, 0x6a4c93, 0xff924c]; // 角色編號配色陣列
    this.initRenderer(); // 初始化渲染器與柔和陰影
    this.initCamera(); // 初始化右上方斜俯視透視攝影機
    this.initLights(); // 初始化光源與柔和陰影貼圖
    this.initWater(); // 建立淡藍色水面
    this.createStripeTexture(); // 建立平台側面黃黑斜條紋貼圖
    this.initPlatforms(); // 建立三塊方形平台
    this.initBridges(); // 建立平台間的黃色欄杆橋樑
    this.initTrees(); // 建立綠樹與紫樹（圓柱樹幹 + 三顆多面體球）
    this.initBenches(); // 建立低多邊形長椅
    this.initStreetLamps(); // 建立低多邊形路燈
    this.initAgents(); // 建立可從一點移動到另一點的路人與騎腳踏車者
    this.bindResize(); // 綁定視窗縮放事件
  } // 建構函式結束

  // 初始化 WebGL 渲染器並啟用柔和陰影
  initRenderer() { // 定義 initRenderer 方法
    this.renderer = new THREE.WebGLRenderer({ antialias: true }); // 建立抗鋸齒 WebGL 渲染器
    this.renderer.setSize(this.p.windowWidth, this.p.windowHeight); // 設定畫布大小為視窗寬高
    this.renderer.setPixelRatio(Math.min(this.p.windowPixelDensity || 1, 2)); // 限制最高像素比
    this.renderer.shadowMap.enabled = true; // 啟用陰影貼圖
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap; // 設定柔和陰影類型
    this.renderer.domElement.style.position = "fixed"; // 固定於視窗
    this.renderer.domElement.style.top = "0"; // 對齊頂部
    this.renderer.domElement.style.left = "0"; // 對齊左側
    this.renderer.domElement.style.zIndex = "0"; // 置於底層
    document.body.appendChild(this.renderer.domElement); // 加入網頁 DOM
  } // initRenderer 結束

  // 初始化右上方斜俯視透視攝影機
  initCamera() { // 定義 initCamera 方法
    const aspect = this.p.windowWidth / Math.max(1, this.p.windowHeight); // 計算螢幕寬高比
    this.camera = new THREE.PerspectiveCamera(40, aspect, 0.5, 300); // 建立透視攝影機
    this.lookTarget = new THREE.Vector3(0, 1.2, 0); // 設定注視中心點
    this.viewDir = new THREE.Vector3(1, 0.85, 1).normalize(); // 設定右上方斜俯視方向
    this.updateCameraFromViewSize(); // 依 viewSize 更新攝影機位置
  } // initCamera 結束

  // 依據 viewSize 調整攝影機距離達成縮放
  updateCameraFromViewSize() { // 定義 updateCameraFromViewSize 方法
    const dist = this.baseDistance * (this.viewSize / 26); // 計算縮放後距離
    this.camera.position.copy(this.lookTarget).addScaledVector(this.viewDir, dist); // 更新攝影機座標
    this.camera.lookAt(this.lookTarget); // 面向注視中心
  } // updateCameraFromViewSize 結束

  // 外部呼叫更新 viewSize
  setViewSize(newSize) { // 定義 setViewSize 方法
    this.viewSize = THREE.MathUtils.clamp(newSize, 10, 65); // 限制 viewSize 介於 10 到 65
    this.updateCameraFromViewSize(); // 重新計算攝影機位置
  } // setViewSize 結束

  // 初始化光源與柔和陰影貼圖
  initLights() { // 定義 initLights 方法
    const hemi = new THREE.HemisphereLight(0xeef8ff, 0x5c8da8, 0.85); // 建立半球光
    this.scene.add(hemi); // 加入場景
    const dir = new THREE.DirectionalLight(0xfff6e5, 1.5); // 建立平行光
    dir.position.set(24, 34, 20); // 置於右上方
    dir.castShadow = true; // 啟用陰影投射
    dir.shadow.mapSize.set(2048, 2048); // 設定陰影貼圖解析度
    dir.shadow.camera.near = 5; // 近裁剪面
    dir.shadow.camera.far = 110; // 遠裁剪面
    const d = 28; // 陰影範圍半徑
    dir.shadow.camera.left = -d; // 左邊界
    dir.shadow.camera.right = d; // 右邊界
    dir.shadow.camera.top = d; // 上邊界
    dir.shadow.camera.bottom = -d; // 下邊界
    dir.shadow.bias = -0.0005; // 減少陰影條紋
    dir.shadow.normalBias = 0.02; // 柔化陰影邊緣
    this.scene.add(dir); // 加入場景
  } // initLights 結束

  // 建立淡藍色水面
  initWater() { // 定義 initWater 方法
    const geo = new THREE.PlaneGeometry(220, 220, 32, 32); // 建立大型水平面
    geo.rotateX(-Math.PI / 2); // 旋轉為水平面
    const mat = new THREE.MeshStandardMaterial({ color: 0x8fd3f4, roughness: 0.25, metalness: 0.1, flatShading: true }); // 淡藍水面材質
    this.waterMesh = new THREE.Mesh(geo, mat); // 建立水面網格
    this.waterMesh.receiveShadow = true; // 接收陰影
    this.scene.add(this.waterMesh); // 加入場景
  } // initWater 結束

  // 建立黃黑斜條紋貼圖
  createStripeTexture() { // 定義 createStripeTexture 方法
    const canvas = document.createElement("canvas"); // 建立離線畫布
    canvas.width = 256; // 寬度 256
    canvas.height = 256; // 高度 256
    const ctx = canvas.getContext("2d"); // 取得 2D 繪圖上下文
    ctx.fillStyle = "#f4c418"; // 黃色底色
    ctx.fillRect(0, 0, 256, 256); // 填滿黃色
    ctx.fillStyle = "#22252a"; // 黑色斜條紋
    for (let i = -256; i < 512; i += 64) { // 迴圈畫斜條紋
      ctx.beginPath(); // 開始路徑
      ctx.moveTo(i, 0); // 左上
      ctx.lineTo(i + 32, 0); // 右上
      ctx.lineTo(i - 224, 256); // 右下
      ctx.lineTo(i - 256, 256); // 左下
      ctx.closePath(); // 閉合路徑
      ctx.fill(); // 填滿黑色
    } // 迴圈結束
    this.hazardTexture = new THREE.CanvasTexture(canvas); // 轉為 Three.js 貼圖
    this.hazardTexture.wrapS = THREE.RepeatWrapping; // 水平重複
    this.hazardTexture.wrapT = THREE.RepeatWrapping; // 垂直重複
    this.hazardTexture.repeat.set(3, 1); // 設定重複次數
    this.hazardTexture.colorSpace = THREE.SRGBColorSpace; // 設定 sRGB 色彩空間
  } // createStripeTexture 結束

  // 建立三塊方形平台
  initPlatforms() { // 定義 initPlatforms 方法
    const configs = [ // 三塊平台座標與尺寸
      { x: -11, z: 4, size: 11, height: 1.8 }, // 左平台
      { x: 11, z: 3, size: 10.5, height: 1.8 }, // 右平台
      { x: 0, z: -9.5, size: 11, height: 1.8 } // 上平台
    ]; // 設定結束
    this.platforms = []; // 儲存平台資訊
    const topMat = new THREE.MeshStandardMaterial({ color: 0xd9e2b8, roughness: 0.75, flatShading: true }); // 頂面材質
    const sideMat = new THREE.MeshStandardMaterial({ map: this.hazardTexture, roughness: 0.55, flatShading: true }); // 黃黑斜條紋側面材質
    configs.forEach((cfg) => { // 逐一建立平台
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(cfg.size, cfg.height, cfg.size), [ // 建立方塊平台
        sideMat, sideMat, topMat, sideMat, sideMat, sideMat // 側面貼黃黑斜條紋、頂面為地坪
      ]); // 網格建立結束
      mesh.position.set(cfg.x, 0.35 + cfg.height * 0.5, cfg.z); // 浮在水面上方
      mesh.castShadow = true; // 投射陰影
      mesh.receiveShadow = true; // 接收陰影
      this.scene.add(mesh); // 加入場景
      this.platforms.push({ ...cfg, topY: 0.35 + cfg.height }); // 記錄頂面高度
    }); // 迴圈結束
  } // initPlatforms 結束

  // 建立連接平台的黃色欄杆橋樑
  initBridges() { // 定義 initBridges 方法
    const deckY = 2.15; // 橋面高度
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd026, roughness: 0.45, flatShading: true }); // 黃色欄杆材質
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xc69c6d, roughness: 0.7, flatShading: true }); // 橋面材質
    const addBridge = (p1, p2, w = 2.4) => { // 建立兩點間橋樑輔助函式
      const a = new THREE.Vector3(p1.x, deckY, p1.z); // 起點
      const b = new THREE.Vector3(p2.x, deckY, p2.z); // 終點
      const diff = new THREE.Vector3().subVectors(b, a); // 向量差
      const len = diff.length(); // 橋長
      const grp = new THREE.Group(); // 橋樑群組
      grp.position.copy(a).addScaledVector(diff, 0.5); // 移至中點
      grp.rotation.y = Math.atan2(diff.x, diff.z); // 旋轉朝向
      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, len), woodMat); // 橋面方塊
      deck.position.y = -0.11; // 對齊頂面
      deck.castShadow = true; // 投射陰影
      deck.receiveShadow = true; // 接收陰影
      grp.add(deck); // 加入群組
      [-w * 0.5 + 0.1, w * 0.5 - 0.1].forEach((sx) => { // 左右黃色欄杆
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, len), yellowMat); // 橫桿
        rail.position.set(sx, 0.85, 0); // 高度
        rail.castShadow = true; // 投射陰影
        grp.add(rail); // 加入群組
        for (let i = 0; i < 4; i++) { // 欄杆立柱
          const z = -len * 0.5 + (i / 3) * len; // 立柱位置
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), yellowMat); // 立柱方塊
          post.position.set(sx, 0.4, z); // 設定位置
          post.castShadow = true; // 投射陰影
          grp.add(post); // 加入群組
        } // 立柱迴圈結束
      }); // 欄杆迴圈結束
      this.scene.add(grp); // 加入場景
    }; // addBridge 結束
    addBridge({ x: -6.2, z: 3.6 }, { x: 6.4, z: 3.2 }); // 左-右橋
    addBridge({ x: -7.6, z: -0.4 }, { x: -3.4, z: -5.4 }); // 左-上橋
    addBridge({ x: 7.4, z: -1.2 }, { x: 3.4, z: -5.6 }); // 右-上橋
  } // initBridges 結束

  // 建立低多邊形樹（圓柱樹幹 + 三顆大小不同的綠色或紫色多面體球）
  createTree(x, y, z, scale, colorHex) { // 定義 createTree 方法
    const grp = new THREE.Group(); // 樹群組
    grp.position.set(x, y, z); // 位置
    grp.scale.setScalar(scale); // 縮放
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 1.5, 7), new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.85, flatShading: true })); // 圓柱樹幹
    trunk.position.y = 0.75; // 底部對齊地面
    trunk.castShadow = true; // 投射陰影
    trunk.receiveShadow = true; // 接收陰影
    grp.add(trunk); // 加入樹群組
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.65, flatShading: true }); // 綠或紫多面體球材質
    [ // 三顆大小不同的多面體球
      { r: 0.95, x: 0, y: 1.95, z: 0 }, // 大球
      { r: 0.68, x: 0.58, y: 1.65, z: 0.32 }, // 中球
      { r: 0.52, x: -0.52, y: 1.55, z: -0.35 } // 小球
    ].forEach((s) => { // 逐一建立球體
      const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(s.r, 1), mat); // 多面體球
      ball.position.set(s.x, s.y, s.z); // 位置
      ball.castShadow = true; // 投射陰影
      ball.receiveShadow = true; // 接收陰影
      grp.add(ball); // 加入樹群組
    }); // 迴圈結束
    this.scene.add(grp); // 加入場景
  } // createTree 結束

  // 在三塊平台上放置綠樹與紫樹
  initTrees() { // 定義 initTrees 方法
    const green = 0x48a842; // 綠色
    const purple = 0x9b5de5; // 紫色
    const [lY, rY, tY] = this.platforms.map((p) => p.topY); // 三塊平台頂面高度
    this.createTree(-13.8, lY, 1.4, 1.05, green); // 左平台綠樹
    this.createTree(-13.2, lY, 6.8, 0.9, purple); // 左平台紫樹
    this.createTree(13.6, rY, 0.5, 1.0, purple); // 右平台紫樹
    this.createTree(13.2, rY, 5.8, 1.1, green); // 右平台綠樹
    this.createTree(-3.2, tY, -12.4, 1.12, green); // 上平台綠樹
    this.createTree(3.2, tY, -12.2, 0.98, purple); // 上平台紫樹
  } // initTrees 結束

  // 用方方塊拼出低多邊形長椅
  initBenches() { // 定義 initBenches 方法
    const wood = new THREE.MeshStandardMaterial({ color: 0xd48c46, roughness: 0.7, flatShading: true }); // 木座材質
    const legMat = new THREE.MeshStandardMaterial({ color: 0x3a404a, roughness: 0.5, flatShading: true }); // 椅腳材質
    this.platforms.forEach((p, idx) => { // 每塊平台放一張長椅
      const grp = new THREE.Group(); // 長椅群組
      grp.position.set(p.x, p.topY, p.z + (idx === 2 ? -2.8 : 2.8)); // 平台邊緣位置
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.72), wood); // 椅座方塊
      seat.position.y = 0.52; // 高度
      seat.castShadow = true; // 投射陰影
      grp.add(seat); // 加入群組
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.55, 0.14), wood); // 椅背方塊
      back.position.set(0, 0.84, -0.28); // 位置
      back.castShadow = true; // 投射陰影
      grp.add(back); // 加入群組
      [-0.85, 0.85].forEach((lx) => { // 左右椅腳
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.65), legMat); // 椅腳方塊
        leg.position.set(lx, 0.26, 0); // 對齊地面
        leg.castShadow = true; // 投射陰影
        grp.add(leg); // 加入群組
      }); // 椅腳迴圈結束
      this.scene.add(grp); // 加入場景
    }); // 平台迴圈結束
  } // initBenches 結束

  // 用圓柱、方方塊與球拼出低多邊形路燈
  initStreetLamps() { // 定義 initStreetLamps 方法
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x363b44, roughness: 0.45, flatShading: true }); // 燈柱材質
    const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff3b0, emissive: 0xffd166, emissiveIntensity: 0.75, flatShading: true }); // 燈球材質
    this.platforms.forEach((p) => { // 每塊平台放一盞路燈
      const grp = new THREE.Group(); // 路燈群組
      grp.position.set(p.x - 3.6, p.topY, p.z); // 位置
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.42), poleMat); // 燈座方塊
      base.position.y = 0.09; // 高度
      base.castShadow = true; // 投射陰影
      grp.add(base); // 加入群組
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.1, 6), poleMat); // 圓柱燈桿
      pole.position.y = 1.65; // 高度
      pole.castShadow = true; // 投射陰影
      grp.add(pole); // 加入群組
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), bulbMat); // 燈球
      bulb.position.set(0.35, 3.15, 0); // 燈頭位置
      bulb.castShadow = true; // 投射陰影
      grp.add(bulb); // 加入群組
      this.scene.add(grp); // 加入場景
    }); // 迴圈結束
  } // initStreetLamps 結束

  // 建立人形角色網格（方方塊 + 球體）
  createPersonMesh(shirtHex, pantsHex = 0x2b2d42) { // 定義 createPersonMesh 方法
    const grp = new THREE.Group(); // 角色群組
    const skin = new THREE.MeshStandardMaterial({ color: 0xf5cba7, roughness: 0.7, flatShading: true }); // 膚色
    const shirt = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65, flatShading: true }); // 上衣
    const pants = new THREE.MeshStandardMaterial({ color: pantsHex, roughness: 0.75, flatShading: true }); // 褲子
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.26), shirt); // 軀幹
    torso.position.y = 0.86; // 高度
    torso.castShadow = true; // 投射陰影
    grp.add(torso); // 加入群組
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.21, 8, 6), skin); // 頭部球體
    head.position.y = 1.36; // 高度
    head.castShadow = true; // 投射陰影
    grp.add(head); // 加入群組
    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.58, 0.16), pants); // 左腿
    leftLeg.position.set(-0.11, 0.29, 0); // 位置
    leftLeg.castShadow = true; // 投射陰影
    grp.add(leftLeg); // 加入群組
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.58, 0.16), pants); // 右腿
    rightLeg.position.set(0.11, 0.29, 0); // 位置
    rightLeg.castShadow = true; // 投射陰影
    grp.add(rightLeg); // 加入群組
    return { grp, leftLeg, rightLeg }; // 回傳群組與腿部參考
  } // createPersonMesh 結束

  // 建立騎腳踏車的路人網格
  createCyclistMesh(shirtHex, bikeHex) { // 定義 createCyclistMesh 方法
    const grp = new THREE.Group(); // 單車群組
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.8, flatShading: true }); // 輪胎材質
    const bikeMat = new THREE.MeshStandardMaterial({ color: bikeHex, roughness: 0.4, flatShading: true }); // 車架材質
    const shirtMat = new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65, flatShading: true }); // 騎士上衣
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xf5cba7, roughness: 0.7, flatShading: true }); // 騎士頭部
    const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.12, 10); // 圓柱車輪
    wheelGeo.rotateZ(Math.PI / 2); // 轉為垂直輪子
    const frontWheel = new THREE.Mesh(wheelGeo, tireMat); // 前輪
    frontWheel.position.set(0, 0.34, 0.55); // 位置
    frontWheel.castShadow = true; // 投射陰影
    grp.add(frontWheel); // 加入群組
    const backWheel = new THREE.Mesh(wheelGeo, tireMat); // 後輪
    backWheel.position.set(0, 0.34, -0.55); // 位置
    backWheel.castShadow = true; // 投射陰影
    grp.add(backWheel); // 加入群組
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.14, 1.15), bikeMat); // 車架方塊
    frame.position.set(0, 0.56, 0); // 高度
    frame.castShadow = true; // 投射陰影
    grp.add(frame); // 加入群組
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.25), shirtMat); // 騎士身體
    torso.position.set(0, 1.05, -0.05); // 位置
    torso.castShadow = true; // 投射陰影
    grp.add(torso); // 加入群組
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), skinMat); // 騎士頭部
    head.position.set(0, 1.48, 0.04); // 位置
    head.castShadow = true; // 投射陰影
    grp.add(head); // 加入群組
    return { grp, frontWheel, backWheel }; // 回傳群組與車輪
  } // createCyclistMesh 結束

  // 初始化走路與騎腳踏車的路人（每人從一點走到另一點並折返）
  initAgents() { // 定義 initAgents 方法
    const y = this.platforms[0].topY; // 平台頂面高度
    const list = [ // 路人與單車清單
      { type: "walk", a: new THREE.Vector3(-11, y, 4), b: new THREE.Vector3(11, y, 3), speed: 2.0, color: 0xff6b6b }, // 走路路人一
      { type: "walk", a: new THREE.Vector3(0, y, -9.5), b: new THREE.Vector3(-11, y, 4), speed: 1.8, color: 0x4ecdc4 }, // 走路路人二
      { type: "bike", a: new THREE.Vector3(11, y, 3), b: new THREE.Vector3(-11, y, 4), speed: 4.4, color: 0xe71d36 }, // 騎車路人一
      { type: "bike", a: new THREE.Vector3(-11, y, 4), b: new THREE.Vector3(0, y, -9.5), speed: 4.2, color: 0x3a86ff } // 騎車路人二
    ]; // 清單結束
    list.forEach((item, idx) => { // 逐一建立路人
      const meshObj = item.type === "bike" ? this.createCyclistMesh(item.color, 0xffbe0b) : this.createPersonMesh(item.color); // 建立模型
      meshObj.grp.position.copy(item.a); // 放在起點 a
      this.scene.add(meshObj.grp); // 加入場景
      this.agents.push({ ...item, meshObj, pos: item.a.clone(), target: item.b.clone(), phase: idx }); // 存入陣列
    }); // 迴圈結束
  } // initAgents 結束

  // 建立本機玩家角色
  spawnLocalPlayer(avatarId = 0) { // 定義 spawnLocalPlayer 方法
    if (this.localPlayer) this.scene.remove(this.localPlayer.meshObj.grp); // 移除舊角色
    const color = this.avatarColors[(avatarId || 0) % this.avatarColors.length]; // 依角色編號選色
    const meshObj = this.createPersonMesh(color, 0x1d3557); // 建立人形角色
    const start = new THREE.Vector3(-10, this.platforms[0].topY, 4); // 出生座標
    meshObj.grp.position.copy(start); // 放置角色
    this.scene.add(meshObj.grp); // 加入場景
    this.localPlayer = { meshObj, pos: start, facing: 0, speed: 5.5, phase: 0 }; // 儲存本機玩家狀態
  } // spawnLocalPlayer 結束

  // 同步 MP.on('players') 傳來的線上玩家狀態
  syncPlayersFromMP(playersData, dt) { // 定義 syncPlayersFromMP 方法
    if (!playersData) return; // 無資料時略過
    const list = Array.isArray(playersData) ? playersData : Object.values(playersData); // 轉為陣列
    const activeIds = new Set(); // 在線 ID 集合
    const y = this.platforms[0].topY; // 平台高度
    list.forEach((p) => { // 走訪每位玩家
      if (!p || !p.id) return; // 略過無效資料
      activeIds.add(p.id); // 記錄在線
      if (this.localPlayer && p.id === this.localPlayer.id) return; // 略過自己
      let entry = this.remoteMeshes.get(p.id); // 查詢是否已有模型
      if (!entry) { // 若尚未建立則新增
        const color = this.avatarColors[(p.avatar || 0) % this.avatarColors.length]; // 依角色編號選色
        const meshObj = this.createPersonMesh(color, 0x264653); // 建立模型
        meshObj.grp.position.set(p.x || 0, y, p.z || 0); // 初始位置
        this.scene.add(meshObj.grp); // 加入場景
        entry = { meshObj, target: new THREE.Vector3(p.x || 0, y, p.z || 0), phase: 0 }; // 追蹤物件
        this.remoteMeshes.set(p.id, entry); // 存入 Map
      } // 新增結束
      entry.target.set(p.x || 0, y, p.z || 0); // 更新目標座標
      entry.meshObj.grp.position.lerp(entry.target, Math.min(1, dt * 12)); // 平滑插值移動
      entry.meshObj.grp.rotation.y = p.facing || 0; // 同步面向
    }); // 迴圈結束
    for (const [id, entry] of this.remoteMeshes.entries()) { // 清理離線玩家
      if (!activeIds.has(id)) { // 若已不在名單
        this.scene.remove(entry.meshObj.grp); // 從場景移除
        this.remoteMeshes.delete(id); // 從 Map 移除
      } // 判斷結束
    } // 清理迴圈結束
  } // syncPlayersFromMP 結束

  // 每幀更新水面、本機控制、路人／單車與遠端玩家
  update(playersData = null) { // 定義 update 方法
    const dt = Math.min(this.clock.getDelta(), 0.05); // 取得安全時間差
    const t = this.clock.elapsedTime; // 取得累計時間
    if (this.waterMesh) this.waterMesh.position.y = Math.sin(t * 1.4) * 0.06; // 水面微幅起伏
    if (this.localPlayer) { // 若有本機玩家
      let dx = 0; // X 方向輸入
      let dz = 0; // Z 方向輸入
      if (this.p.keyIsDown(87) || this.p.keyIsDown(this.p.UP_ARROW)) dz -= 1; // W / 上鍵
      if (this.p.keyIsDown(83) || this.p.keyIsDown(this.p.DOWN_ARROW)) dz += 1; // S / 下鍵
      if (this.p.keyIsDown(65) || this.p.keyIsDown(this.p.LEFT_ARROW)) dx -= 1; // A / 左鍵
      if (this.p.keyIsDown(68) || this.p.keyIsDown(this.p.RIGHT_ARROW)) dx += 1; // D / 右鍵
      const dir = new THREE.Vector3(dx, 0, dz); // 方向向量
      if (dir.lengthSq() > 0) { // 有移動輸入
        dir.normalize(); // 正規化
        this.localPlayer.pos.addScaledVector(dir, this.localPlayer.speed * dt); // 更新位置
        this.localPlayer.facing = Math.atan2(dir.x, dir.z); // 更新面向
        this.localPlayer.meshObj.grp.position.copy(this.localPlayer.pos); // 同步模型位置
        this.localPlayer.meshObj.grp.rotation.y = this.localPlayer.facing; // 同步模型朝向
        this.localPlayer.phase += dt * 14; // 走路動畫相位
        const sw = Math.sin(this.localPlayer.phase) * 0.55; // 擺動角度
        this.localPlayer.meshObj.leftLeg.rotation.x = sw; // 左腿擺動
        this.localPlayer.meshObj.rightLeg.rotation.x = -sw; // 右腿擺動
      } // 移動結束
    } // 本機玩家更新結束
    this.agents.forEach((ag) => { // 更新路人與騎腳踏車者
      const diff = new THREE.Vector3().subVectors(ag.target, ag.pos); // 往目標向量
      const dist = diff.length(); // 剩餘距離
      const step = ag.speed * dt; // 本幀步長
      if (dist <= step) { // 抵達目標點則折返
        ag.pos.copy(ag.target); // 對齊端點
        ag.target.copy(ag.target.distanceTo(ag.b) < 0.05 ? ag.a : ag.b); // 切換另一端點
      } else { // 繼續前進
        diff.normalize(); // 正規化
        ag.pos.addScaledVector(diff, step); // 推進位置
        ag.meshObj.grp.rotation.y = Math.atan2(diff.x, diff.z); // 轉向移動方向
      } // 移動判斷結束
      ag.meshObj.grp.position.copy(ag.pos); // 更新模型座標
      ag.phase += dt * ag.speed * 3; // 更新動畫相位
      if (ag.type === "walk") { // 走路路人擺腿
        const sw = Math.sin(ag.phase) * 0.55; // 擺幅
        ag.meshObj.leftLeg.rotation.x = sw; // 左腿
        ag.meshObj.rightLeg.rotation.x = -sw; // 右腿
      } else { // 騎單車路人轉輪
        ag.meshObj.frontWheel.rotation.x += dt * ag.speed * 2.5; // 前輪
        ag.meshObj.backWheel.rotation.x += dt * ag.speed * 2.5; // 後輪
      } // 動畫結束
    }); // 路人迴圈結束
    this.syncPlayersFromMP(playersData, dt); // 同步其他線上玩家
    this.renderer.render(this.scene, this.camera); // 渲染畫面與柔和陰影
  } // update 結束

  // 視窗大小改變時更新攝影機與渲染器
  handleResize() { // 定義 handleResize 方法
    const w = this.p.windowWidth; // 新寬度
    const h = Math.max(1, this.p.windowHeight); // 新高度
    this.camera.aspect = w / h; // 更新寬高比
    this.camera.updateProjectionMatrix(); // 更新投影矩陣
    this.renderer.setSize(w, h); // 更新畫布大小
  } // handleResize 結束

  // 綁定視窗縮放監聽器
  bindResize() { // 定義 bindResize 方法
    window.addEventListener("resize", () => this.handleResize()); // 監聽 resize
  } // bindResize 結束
} // LowPolyWaterScene 類別結束