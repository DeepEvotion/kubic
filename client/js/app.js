// Configuration
const CONFIG = {
    API_URL: 'http://127.0.0.1:5000/api',
    DICE_TYPES: { d4: 4, d6: 6, d8: 8, d10: 10, d12: 12, d20: 20, d100: 100 }
};

// Application State
const state = {
    token: localStorage.getItem('token') || null,
    userId: localStorage.getItem('userId') || null,
    username: localStorage.getItem('username') || null,
    isAuthenticated: false,
    isAuthMode: 'login', // 'login' or 'register'
    diceConfig: {
        diceCount: 1,
        faceCount: 6,
        faces: []
    },
    rollHistory: [],
    settingsPanelOpen: false,
    advancedSettingsOpen: false,
    multiplayer: {
        isInRoom: false,
        roomCode: null,
        isHost: false,
        participants: [],
        socket: null
    }
};

// DOM Elements
const elements = {
    authModal: document.getElementById('authModal'),
    authTitle: document.getElementById('authTitle'),
    authUsername: document.getElementById('authUsername'),
    authPassword: document.getElementById('authPassword'),
    authError: document.getElementById('authError'),
    authSubmitBtn: document.getElementById('authSubmitBtn'),
    authSwitchBtn: document.getElementById('authSwitchBtn'),
    app: document.getElementById('app'),
    usernameDisplay: document.getElementById('usernameDisplay'),
    logoutBtn: document.getElementById('logoutBtn'),
    historyList: document.getElementById('historyList'),
    diceViewport: document.getElementById('diceViewport'),
    threeCanvas: document.getElementById('threeCanvas'),
    settingsBtn: document.getElementById('settingsBtn'),
    rollBtn: document.getElementById('rollBtn'),
    settingsPanel: document.getElementById('settingsPanel'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    diceCount: document.getElementById('diceCount'),
    faceCount: document.getElementById('faceCount'),
    customFaceGroup: document.getElementById('customFaceGroup'),
    customFaceCount: document.getElementById('customFaceCount'),
    advancedToggle: document.getElementById('advancedToggle'),
    advancedSettings: document.getElementById('advancedSettings'),
    faceFilter: document.getElementById('faceFilter'),
    facesList: document.getElementById('facesList'),
    saveSettingsBtn: document.getElementById('saveSettingsBtn'),
    // Multiplayer elements
    multiplayerPanel: document.getElementById('multiplayerPanel'),
    multiplayerContent: document.getElementById('multiplayerContent'),
    multiplayerStatus: document.getElementById('multiplayerStatus'),
    statusText: document.getElementById('statusText'),
    togglePanelBtn: document.getElementById('togglePanelBtn'),
    multiplayerControls: document.getElementById('multiplayerControls'),
    createRoomBtn: document.getElementById('createRoomBtn'),
    joinRoomInput: document.getElementById('joinRoomInput'),
    joinRoomBtn: document.getElementById('joinRoomBtn'),
    roomInfo: document.getElementById('roomInfo'),
    roomCodeDisplay: document.getElementById('roomCodeDisplay'),
    copyLinkBtn: document.getElementById('copyLinkBtn'),
    participantCount: document.getElementById('participantCount'),
    participantsList: document.getElementById('participantsList'),
    leaveRoomBtn: document.getElementById('leaveRoomBtn')
};

// Three.js Scene
let scene, camera, renderer, dice = [];
let isRolling = false;

// ============================================================================
// INITIALIZATION
// ============================================================================

function init() {
    setupEventListeners();
    initResizeHandles();
    
    if (state.token) {
        verifyToken();
    } else {
        showAuthModal();
    }
    
    // Check for room code in URL or localStorage
    checkAndRejoinRoom();
}

function checkAndRejoinRoom() {
    // Check URL parameter first
    const urlParams = new URLSearchParams(window.location.search);
    const roomCodeFromUrl = urlParams.get('room');
    
    // Check localStorage for saved room
    const savedRoomCode = localStorage.getItem('currentRoomCode');
    
    const roomCode = roomCodeFromUrl || savedRoomCode;
    
    if (roomCode && state.token) {
        console.log('🔄 Attempting to rejoin room:', roomCode);
        
        // Wait for authentication to complete
        setTimeout(() => {
            if (state.isAuthenticated) {
                state.multiplayer.roomCode = roomCode;
                
                // Initialize socket and join room
                initSocket();
                
                setTimeout(() => {
                    if (state.multiplayer.socket) {
                        // ВАЖНО: Используем rejoin_room вместо join_room для переподключения
                        state.multiplayer.socket.emit('rejoin_room', {
                            roomCode: roomCode,
                            userId: state.userId,
                            username: state.username
                        });
                        
                        // Listen for room_joined response to get correct host status
                        state.multiplayer.socket.once('room_joined', (data) => {
                            if (data.success) {
                                state.multiplayer.isInRoom = true;
                                // ВАЖНО: используем isHost от сервера, а не из localStorage
                                state.multiplayer.isHost = data.isHost || false;
                                state.multiplayer.participants = data.participants;
                                
                                console.log('✅ Rejoined room:', roomCode, '| Is host:', state.multiplayer.isHost);
                                
                                // Update localStorage with correct status from server
                                localStorage.setItem('isRoomHost', state.multiplayer.isHost.toString());
                                
                                updateMultiplayerUI();
                                updateMultiplayerStatus(`Комната: ${roomCode}`, true);
                            }
                        });
                        
                        // Обработка ошибки подключения
                        state.multiplayer.socket.once('error', (errorData) => {
                            console.error('❌ Failed to rejoin room:', errorData.message);
                            // Очищаем данные комнаты при ошибке
                            localStorage.removeItem('currentRoomCode');
                            localStorage.removeItem('isRoomHost');
                            window.history.pushState({}, '', '/');
                        });
                    }
                }, 500);
            }
        }, 1000);
    }
}

function setupEventListeners() {
    // Auth
    elements.authSubmitBtn.addEventListener('click', handleAuth);
    elements.authSwitchBtn.addEventListener('click', switchAuthMode);
    elements.authPassword.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleAuth();
    });
    elements.logoutBtn.addEventListener('click', logout);
    
    // Mobile menu
    const mobileMenuBtn = document.getElementById('mobileMenuBtn');
    const userInfo = document.getElementById('userInfo');
    if (mobileMenuBtn && userInfo) {
        mobileMenuBtn.addEventListener('click', () => {
            mobileMenuBtn.classList.toggle('active');
            userInfo.classList.toggle('mobile-menu-open');
        });
        
        // Close mobile menu when clicking outside
        document.addEventListener('click', (e) => {
            if (!mobileMenuBtn.contains(e.target) && !userInfo.contains(e.target)) {
                mobileMenuBtn.classList.remove('active');
                userInfo.classList.remove('mobile-menu-open');
            }
        });
    }
    
    // Settings
    elements.settingsBtn.addEventListener('click', toggleSettingsPanel);
    elements.closeSettingsBtn.addEventListener('click', toggleSettingsPanel);
    elements.advancedToggle.addEventListener('click', toggleAdvancedSettings);
    elements.diceCount.addEventListener('change', updateDiceCount);
    elements.faceCount.addEventListener('change', updateFaceCount);
    elements.customFaceCount.addEventListener('change', updateCustomFaceCount);
    elements.customFaceCount.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') updateCustomFaceCount();
    });
    elements.faceFilter.addEventListener('input', filterFaces);
    elements.saveSettingsBtn.addEventListener('click', saveConfig);
    
    // Roll
    elements.rollBtn.addEventListener('click', performRoll);
    
    // History
    const clearHistoryBtn = document.getElementById('clearHistoryBtn');
    if (clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', clearHistory);
    }
    
    // Multiplayer
    elements.createRoomBtn.addEventListener('click', createRoom);
    elements.joinRoomBtn.addEventListener('click', joinRoom);
    elements.leaveRoomBtn.addEventListener('click', leaveRoom);
    elements.togglePanelBtn.addEventListener('click', toggleMultiplayerPanel);
    elements.copyLinkBtn.addEventListener('click', copyRoomLink);
    elements.joinRoomInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') joinRoom();
    });
}

// ============================================================================
// AUTHENTICATION
// ============================================================================

function showAuthModal() {
    elements.authModal.classList.remove('hidden');
    elements.app.classList.add('hidden');
}

function hideAuthModal() {
    elements.authModal.classList.add('hidden');
    elements.app.classList.remove('hidden');
}

function switchAuthMode() {
    state.isAuthMode = state.isAuthMode === 'login' ? 'register' : 'login';
    
    if (state.isAuthMode === 'login') {
        elements.authTitle.textContent = 'Вход в систему';
        elements.authSubmitBtn.textContent = 'Войти';
        elements.authSwitchBtn.textContent = 'Регистрация';
    } else {
        elements.authTitle.textContent = 'Регистрация';
        elements.authSubmitBtn.textContent = 'Зарегистрироваться';
        elements.authSwitchBtn.textContent = 'Уже есть аккаунт?';
    }
    
    elements.authError.textContent = '';
}

async function handleAuth() {
    const username = elements.authUsername.value.trim();
    const password = elements.authPassword.value;
    
    if (!username || !password) {
        elements.authError.textContent = 'Заполните все поля';
        return;
    }
    
    const endpoint = state.isAuthMode === 'login' ? '/auth/login' : '/auth/register';
    
    try {
        const response = await fetch(CONFIG.API_URL + endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        
        const data = await response.json();
        
        if (!data.success) {
            elements.authError.textContent = data.message;
            return;
        }
        
        if (state.isAuthMode === 'register') {
            // After registration, switch to login
            elements.authError.textContent = '';
            switchAuthMode();
            elements.authUsername.value = username;
            elements.authPassword.value = '';
            return;
        }
        
        // Login successful
        state.token = data.token;
        state.userId = data.userId;
        state.username = data.username;
        state.isAuthenticated = true;
        
        localStorage.setItem('token', data.token);
        localStorage.setItem('userId', data.userId);
        localStorage.setItem('username', data.username);
        
        hideAuthModal();
        initApp();
        
    } catch (error) {
        console.error('Auth error:', error);
        elements.authError.textContent = 'Ошибка сервера';
    }
}

async function verifyToken() {
    try {
        const response = await fetch(CONFIG.API_URL + '/auth/verify', {
            headers: { 'Authorization': `Bearer ${state.token}` }
        });
        
        const data = await response.json();
        
        if (data.valid) {
            state.isAuthenticated = true;
            hideAuthModal();
            initApp();
        } else {
            logout();
        }
    } catch (error) {
        console.error('Verify error:', error);
        logout();
    }
}

function logout() {
    if (state.token) {
        fetch(CONFIG.API_URL + '/auth/logout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ token: state.token })
        }).catch(console.error);
    }
    
    state.token = null;
    state.userId = null;
    state.username = null;
    state.isAuthenticated = false;
    
    localStorage.removeItem('token');
    localStorage.removeItem('userId');
    localStorage.removeItem('username');
    
    showAuthModal();
    
    // Clean up Three.js
    if (renderer) {
        renderer.dispose();
        elements.threeCanvas.innerHTML = '';
    }
}

// ============================================================================
// APP INITIALIZATION
// ============================================================================

async function initApp() {
    elements.usernameDisplay.textContent = state.username;
    
    // Load user config
    await loadConfig();
    
    // Load history from localStorage
    loadHistoryFromLocalStorage();
    
    // Initialize Three.js
    initThreeJS();
    
    // Initialize default faces
    initializeFaces();
    
    // Render faces list
    renderFacesList();
    
    // Синхронизируем кубики с загруженной конфигурацией
    setTimeout(() => {
        syncDiceWithConfig();
    }, 1000);
    
    // Check for room code in URL
    checkURLForRoomCode();
}

function checkURLForRoomCode() {
    const urlParams = new URLSearchParams(window.location.search);
    const roomCode = urlParams.get('room');
    
    if (roomCode) {
        console.log('🔗 Room code found in URL:', roomCode);
        
        // Initialize socket and join room
        initSocket();
        
        // Wait a bit for socket to connect
        setTimeout(() => {
            elements.joinRoomInput.value = roomCode;
            joinRoom();
        }, 500);
    }
}

function attemptReconnect() {
    // Socket.IO handles reconnection automatically with exponential backoff
    // We just need to handle the UI state
    console.log('🔄 Attempting to reconnect...');
}

async function loadConfig() {
    try {
        const response = await fetch(CONFIG.API_URL + '/user/config', {
            headers: { 'Authorization': `Bearer ${state.token}` }
        });
        
        const data = await response.json();
        
        if (data.success) {
            state.diceConfig = data.diceConfig;
            elements.diceCount.value = state.diceConfig.diceCount;
            elements.faceCount.value = state.diceConfig.faceCount;
        }
    } catch (error) {
        console.error('Load config error:', error);
    }
}

function initializeFaces() {
    if (state.diceConfig.faces.length === 0) {
        const faceCount = state.diceConfig.faceCount;
        state.diceConfig.faces = [];
        
        for (let i = 0; i < faceCount; i++) {
            state.diceConfig.faces.push({
                index: i,
                content: String(i + 1),
                contentType: 'text',
                probability: 100.0 / faceCount
            });
        }
    }
}

// ============================================================================
// THREE.JS 3D RENDERING
// ============================================================================

function initThreeJS() {
    console.log('🚀 Initializing Three.js...');
    
    // Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x1a1a2e);
    console.log('✅ Scene created');
    
    // Camera
    const width = elements.threeCanvas.clientWidth;
    const height = elements.threeCanvas.clientHeight;
    console.log(`📐 Canvas size: ${width}x${height}`);
    
    camera = new THREE.PerspectiveCamera(75, width / height, 0.1, 1000);
    camera.position.z = 5;
    console.log('✅ Camera created at z=5');
    
    // Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    elements.threeCanvas.appendChild(renderer.domElement);
    
    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);
    
    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 5, 5);
    scene.add(directionalLight);
    
    // OrbitControls for mouse rotation
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableZoom = true;
    controls.enablePan = false;
    
    // Create dice
    createDice();
    
    // Render
    animate();
    
    // Handle resize
    window.addEventListener('resize', onWindowResize);
}

function createDice() {
    console.log('🎲 Creating dice...');
    
    // Clear existing dice
    dice.forEach(die => scene.remove(die));
    dice = [];
    
    const count = state.diceConfig.diceCount;
    const faceCount = state.diceConfig.faceCount;
    
    console.log(`Count: ${count}, FaceCount: ${faceCount}`);
    
    // Grid layout: 4 dice per row
    const dicePerRow = 4;
    const spacing = 3; // Increased spacing
    
    for (let i = 0; i < count; i++) {
        const die = createSingleDie(faceCount);
        
        // Calculate grid position
        const row = Math.floor(i / dicePerRow);
        const col = i % dicePerRow;
        
        const rowCount = Math.ceil(count / dicePerRow);
        const colCount = Math.min(count, dicePerRow);
        
        // Center the grid
        die.position.x = (col - (colCount - 1) / 2) * spacing;
        die.position.y = ((rowCount - 1) / 2 - row) * spacing;
        die.position.z = 0;
        
        // Make dice bigger
        die.scale.set(1.5, 1.5, 1.5);
        
        scene.add(die);
        dice.push(die);
        
        console.log(`✅ Die ${i + 1} created at position:`, die.position);
    }
    
    // Adjust camera based on number of dice
    adjustCamera(count);
    
    console.log(`📷 Camera position:`, camera.position);
    console.log(`🎲 Total dice in scene: ${dice.length}`);
}

function createD4UVTexture() {
    // Create UV texture for Tetrahedron (d4)
    // Three.js TetrahedronGeometry uses equilateral triangle UV mapping
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    
    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 512);
    
    // Draw a simple pattern with all 4 numbers spread across the texture
    // Each number will appear on different parts of the UV space
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 80px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Place numbers in a pattern that covers the UV space
    // TetrahedronGeometry UV tends to use the full 0-1 range
    ctx.fillText('1', 128, 128);
    ctx.fillText('2', 384, 128);
    ctx.fillText('3', 128, 384);
    ctx.fillText('4', 384, 384);
    
    // Also add numbers in center areas for better coverage
    ctx.font = 'bold 60px Arial';
    ctx.fillText('1', 256, 64);
    ctx.fillText('2', 448, 256);
    ctx.fillText('3', 256, 448);
    ctx.fillText('4', 64, 256);
    
    const texture = new THREE.CanvasTexture(canvas);
    return new THREE.MeshStandardMaterial({ 
        map: texture,
        roughness: 0.5,
        metalness: 0.1
    });
}

function createSingleDie(faceCount) {
    let geometry;
    let material;
    
    // Map of supported dice geometries
    const supportedDice = {
        4: { geometry: () => new THREE.TetrahedronGeometry(1), name: 'd4' },
        6: { geometry: () => new THREE.BoxGeometry(1, 1, 1), name: 'd6' },
        8: { geometry: () => new THREE.OctahedronGeometry(1), name: 'd8' },
        10: { geometry: () => new THREE.DodecahedronGeometry(1), name: 'd10' },
        12: { geometry: () => new THREE.DodecahedronGeometry(1), name: 'd12' },
        20: { geometry: () => new THREE.IcosahedronGeometry(1), name: 'd20' },
        100: { geometry: () => new THREE.SphereGeometry(1, 32, 32), name: 'd100' }
    };
    
    if (supportedDice[faceCount]) {
        // Use specific geometry for supported dice
        const diceInfo = supportedDice[faceCount];
        geometry = diceInfo.geometry();
        
        if (faceCount === 4) {
            // d4 uses single material with UV texture
            material = createD4UVTexture();
        } else if (faceCount === 6) {
            // d6 uses special materials with dots or custom faces
            material = createDiceMaterials(6);
        } else if (faceCount === 8) {
            // d8 uses custom UV texture
            material = createD8UVTexture();
        } else if (faceCount === 10) {
            // d10 uses custom UV texture
            material = createD10UVTexture();
        } else {
            // All other dice use simple single material with label
            material = createSimpleDiceMaterial(faceCount);
        }
    } else {
        // For custom face counts, use sphere and show warning
        console.warn(`Кубик d${faceCount} не имеет специальной геометрии. Используется сфера.`);
        geometry = new THREE.SphereGeometry(1, 32, 32);
        material = createSimpleDiceMaterial(faceCount);
        
        // Show user notification
        if (!window.customDiceWarningShown) {
            alert(`⚠️ Кубик d${faceCount} не имеет стандартной 3D формы.\nБудет использована сфера. Результаты будут корректными!`);
            window.customDiceWarningShown = true;
        }
    }
    
    const die = new THREE.Mesh(geometry, material);
    die.userData.faceCount = faceCount;
    return die;
}

function createNumberedMaterials(faceCount) {
    // Create array of materials with numbers for each face
    console.log(`Creating ${faceCount} numbered materials for d${faceCount}`);
    
    const materials = [];
    
    for (let i = 1; i <= faceCount; i++) {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        
        // Draw white background
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 256, 256);
        
        // Draw the number - BIG and centered
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 160px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(i.toString(), 128, 128);
        
        const texture = new THREE.CanvasTexture(canvas);
        materials.push(new THREE.MeshStandardMaterial({ 
            map: texture,
            roughness: 0.5,
            metalness: 0.1
        }));
    }
    
    return materials;
}

function createNumberedMaterial(faceCount) {
    // Create material showing all possible numbers for this dice
    console.log(`Creating numbered material for d${faceCount}`);
    
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    
    // Draw white background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 512);
    
    // Draw dice type at top
    ctx.fillStyle = '#999999';
    ctx.font = 'bold 48px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(`d${faceCount}`, 256, 30);
    
    // Draw range of numbers
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 80px Arial';
    ctx.textBaseline = 'middle';
    
    if (faceCount <= 20) {
        // For small dice, show all numbers in a grid
        const numbersPerRow = Math.ceil(Math.sqrt(faceCount));
        const cellWidth = 512 / numbersPerRow;
        const cellHeight = 400 / Math.ceil(faceCount / numbersPerRow);
        
        for (let i = 1; i <= faceCount; i++) {
            const row = Math.floor((i - 1) / numbersPerRow);
            const col = (i - 1) % numbersPerRow;
            const x = col * cellWidth + cellWidth / 2;
            const y = row * cellHeight + cellHeight / 2 + 100;
            
            ctx.font = `bold ${Math.min(60, cellHeight * 0.6)}px Arial`;
            ctx.fillText(i.toString(), x, y);
        }
    } else {
        // For large dice (d100), show range
        ctx.font = 'bold 120px Arial';
        ctx.fillText('1', 256, 200);
        ctx.font = 'bold 60px Arial';
        ctx.fillText('—', 256, 280);
        ctx.font = 'bold 120px Arial';
        ctx.fillText(faceCount.toString(), 256, 380);
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    
    return new THREE.MeshStandardMaterial({ 
        map: texture,
        roughness: 0.5,
        metalness: 0.1
    });
}

function createD10UVTexture() {
    // Create UV texture for d10 (uses DodecahedronGeometry with 12 faces)
    // Single large number in center - simpler approach
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    
    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 512, 512);
    
    // Draw d10 label in center
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 120px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('d10', 256, 200);
    
    ctx.font = 'bold 80px Arial';
    ctx.fillStyle = '#666666';
    ctx.fillText('1-10', 256, 320);
    
    const texture = new THREE.CanvasTexture(canvas);
    return new THREE.MeshStandardMaterial({ 
        map: texture,
        roughness: 0.5,
        metalness: 0.1
    });
}

function createD8UVTexture() {
    // Create UV texture for Octahedron (d8) with 8 triangular faces
    // Three.js OctahedronGeometry has a specific UV layout
    const canvas = document.createElement('canvas');
    canvas.width = 1024;
    canvas.height = 1024;
    const ctx = canvas.getContext('2d');
    
    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 1024, 1024);
    
    // Three.js Octahedron UV mapping:
    // The UV coordinates map faces in a 2x4 grid pattern
    // Top row: 4 faces (upper pyramid)
    // Bottom row: 4 faces (lower pyramid)
    
    const faceWidth = 256;  // 1024 / 4
    const faceHeight = 512; // 1024 / 2
    
    // UV layout for octahedron faces - adjusted positions for triangle centers
    // Numbers positioned at centroid of each triangular face
    const facePositions = [
        { num: 1, x: 0, y: 0, offsetY: 80 },
        { num: 2, x: 256, y: 0, offsetY: 80 },
        { num: 3, x: 512, y: 0, offsetY: 80 },
        { num: 4, x: 768, y: 0, offsetY: 80 },
        { num: 5, x: 0, y: 512, offsetY: -80 },
        { num: 6, x: 256, y: 512, offsetY: -80 },
        { num: 7, x: 512, y: 512, offsetY: -80 },
        { num: 8, x: 768, y: 512, offsetY: -80 }
    ];
    
    ctx.fillStyle = '#000000';
    ctx.font = 'bold 100px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    // Draw numbers in each face position
    facePositions.forEach(face => {
        const centerX = face.x + faceWidth / 2;
        const centerY = face.y + faceHeight / 2 + (face.offsetY || 0);
        ctx.fillText(face.num.toString(), centerX, centerY);
    });
    
    const texture = new THREE.CanvasTexture(canvas);
    return new THREE.MeshStandardMaterial({ 
        map: texture,
        roughness: 0.5,
        metalness: 0.1
    });
}

function createSimpleDiceMaterial(faceCount) {
    // Create elegant material with dice type and visual appeal
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    
    // Create gradient background (white to light gray)
    const gradient = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
    gradient.addColorStop(0, '#ffffff');
    gradient.addColorStop(1, '#f0f0f0');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 512, 512);
    
    // Add subtle border
    ctx.strokeStyle = '#cccccc';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 508, 508);
    
    // Draw dice type
    ctx.fillStyle = '#333333';
    ctx.font = 'bold 120px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    
    if (faceCount === 100) {
        ctx.fillText('d100', 256, 200);
        ctx.font = 'bold 80px Arial';
        ctx.fillStyle = '#666666';
        ctx.fillText('1-100', 256, 320);
    } else if (faceCount === 4) {
        ctx.fillText('d4', 256, 200);
        ctx.font = 'bold 60px Arial';
        ctx.fillStyle = '#666666';
        ctx.fillText('1-4', 256, 300);
    } else if (faceCount === 10) {
        ctx.fillText('d10', 256, 200);
        ctx.font = 'bold 60px Arial';
        ctx.fillStyle = '#666666';
        ctx.fillText('1-10', 256, 300);
    } else if (faceCount === 12) {
        ctx.fillText('d12', 256, 200);
        ctx.font = 'bold 60px Arial';
        ctx.fillStyle = '#666666';
        ctx.fillText('1-12', 256, 300);
    } else if (faceCount === 20) {
        ctx.fillText('d20', 256, 200);
        ctx.font = 'bold 60px Arial';
        ctx.fillStyle = '#666666';
        ctx.fillText('1-20', 256, 300);
    } else {
        ctx.fillText(`d${faceCount}`, 256, 200);
        ctx.font = 'bold 60px Arial';
        ctx.fillStyle = '#666666';
        ctx.fillText(`1-${faceCount}`, 256, 300);
    }
    
    const texture = new THREE.CanvasTexture(canvas);
    return new THREE.MeshStandardMaterial({ 
        map: texture,
        roughness: 0.4,
        metalness: 0.2
    });
}

function createDiceMaterials(faceCount) {
    const materials = [];
    
    // CRITICAL: Three.js BoxGeometry material order is:
    // [right(+X), left(-X), top(+Y), bottom(-Y), front(+Z), back(-Z)]
    // We assign numbers to match standard dice (opposite faces sum to 7)
    const faceNumbers = [1, 6, 2, 5, 3, 4];
    
    for (let i = 0; i < 6; i++) {
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        
        // Clear canvas
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 256, 256);
        
        // Draw number or dots
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 120px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        const number = faceNumbers[i];
        
        if (faceCount === 6) {
            // For d6: draw dots
            drawDots(ctx, number);
        } else {
            // Draw numbers for other dice
            ctx.fillText(number.toString(), 128, 128);
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        materials.push(new THREE.MeshStandardMaterial({ 
            map: texture,
            roughness: 0.5,
            metalness: 0.1
        }));
    }
    
    return materials;
}

function drawDots(ctx, number) {
    const dotRadius = 20;
    const positions = {
        1: [[128, 128]],
        2: [[64, 64], [192, 192]],
        3: [[64, 64], [128, 128], [192, 192]],
        4: [[64, 64], [192, 64], [64, 192], [192, 192]],
        5: [[64, 64], [192, 64], [128, 128], [64, 192], [192, 192]],
        6: [[64, 64], [192, 64], [64, 128], [192, 128], [64, 192], [192, 192]]
    };
    
    const dots = positions[number] || [];
    dots.forEach(([x, y]) => {
        ctx.beginPath();
        ctx.arc(x, y, dotRadius, 0, Math.PI * 2);
        ctx.fill();
    });
}

function adjustCamera(diceCount) {
    const rowCount = Math.ceil(diceCount / 4);
    const distance = 5 + rowCount * 1.5;
    camera.position.z = distance;
}

function animate() {
    requestAnimationFrame(animate);
    
    // Update controls for mouse rotation
    if (controls) {
        controls.update();
    }
    
    renderer.render(scene, camera);
}

function onWindowResize() {
    const width = elements.threeCanvas.clientWidth;
    const height = elements.threeCanvas.clientHeight;
    
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    
    renderer.setSize(width, height);
}

// ============================================================================
// SETTINGS PANEL
// ============================================================================

function toggleSettingsPanel() {
    state.settingsPanelOpen = !state.settingsPanelOpen;
    
    if (state.settingsPanelOpen) {
        elements.settingsPanel.classList.remove('hidden');
        // Небольшая задержка для применения display
        requestAnimationFrame(() => {
            elements.settingsPanel.classList.add('open');
            setTimeout(() => onWindowResize(), 350);
        });
    } else {
        elements.settingsPanel.classList.remove('open');
        setTimeout(() => {
            elements.settingsPanel.classList.add('hidden');
            onWindowResize();
        }, 350);
    }
}

function toggleAdvancedSettings() {
    state.advancedSettingsOpen = !state.advancedSettingsOpen;
    
    if (state.advancedSettingsOpen) {
        elements.advancedSettings.classList.remove('hidden');
        elements.advancedToggle.textContent = 'Меньше ▲';
    } else {
        elements.advancedSettings.classList.add('hidden');
        elements.advancedToggle.textContent = 'Больше ▼';
    }
}

function updateDiceCount(skipBroadcast = false) {
    const count = parseInt(elements.diceCount.value);
    if (count >= 1 && count <= 10) {
        state.diceConfig.diceCount = count;
        createDice();
        
        // Обновляем текстуры после создания кубиков
        setTimeout(() => {
            updateDiceTextures();
        }, 100);
        
        // Broadcast dice type change if in multiplayer room and is host
        if (!skipBroadcast && state.multiplayer.isInRoom && state.multiplayer.isHost) {
            broadcastDiceTypeChange();
        }
    }
}

function updateFaceCount(skipBroadcast = false) {
    const selectedValue = elements.faceCount.value;
    
    if (selectedValue === 'custom') {
        // Show custom input field
        elements.customFaceGroup.style.display = 'block';
        return;
    } else {
        // Hide custom input field
        elements.customFaceGroup.style.display = 'none';
        
        const faceCount = parseInt(selectedValue);
        state.diceConfig.faceCount = faceCount;
    }
    
    // Reinitialize faces
    state.diceConfig.faces = [];
    initializeFaces();
    renderFacesList();
    
    // Recreate dice with new geometry
    createDice();
    
    // Broadcast dice type change if in multiplayer room and is host
    if (!skipBroadcast && state.multiplayer.isInRoom && state.multiplayer.isHost) {
        broadcastDiceTypeChange();
    }
}

function updateCustomFaceCount(skipBroadcast = false) {
    const customCount = parseInt(elements.customFaceCount.value);
    
    if (isNaN(customCount) || customCount < 2 || customCount > 1000) {
        alert('Пожалуйста, введите число от 2 до 1000');
        return;
    }
    
    state.diceConfig.faceCount = customCount;
    
    // Reinitialize faces
    state.diceConfig.faces = [];
    initializeFaces();
    renderFacesList();
    
    // Recreate dice with new geometry
    createDice();
    
    // Broadcast dice type change if in multiplayer room and is host
    if (!skipBroadcast && state.multiplayer.isInRoom && state.multiplayer.isHost) {
        broadcastDiceTypeChange();
    }
}

function updateDiceTextures() {
    // Update textures for all dice
    dice.forEach(die => {
        const faceCount = state.diceConfig.faceCount;
        
        if (Array.isArray(die.material)) {
            // d6 with multiple materials (one per face)
            const faceNumbers = [1, 6, 2, 5, 3, 4];
            
            die.material.forEach((mat, i) => {
                const faceNum = faceNumbers[i];
                const faceData = state.diceConfig.faces[faceNum - 1];
                
                if (faceData) {
                    updateSingleFaceTexture(mat, faceData, faceCount);
                }
            });
        } else {
            // Other dice types with single material
            // For these, we show numbers on the texture
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 512;
            const ctx = canvas.getContext('2d');
            
            // Draw white background
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, 512, 512);
            
            // Draw dice type at top
            ctx.fillStyle = '#999999';
            ctx.font = 'bold 48px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'top';
            ctx.fillText(`d${faceCount}`, 256, 30);
            
            // Draw numbers for all faces
            ctx.fillStyle = '#000000';
            ctx.font = 'bold 80px Arial';
            ctx.textBaseline = 'middle';
            
            if (faceCount <= 20) {
                // For small dice, show all numbers in a grid
                const numbersPerRow = Math.ceil(Math.sqrt(faceCount));
                const cellWidth = 512 / numbersPerRow;
                const cellHeight = 400 / Math.ceil(faceCount / numbersPerRow);
                
                for (let i = 1; i <= faceCount; i++) {
                    const row = Math.floor((i - 1) / numbersPerRow);
                    const col = (i - 1) % numbersPerRow;
                    const x = col * cellWidth + cellWidth / 2;
                    const y = row * cellHeight + cellHeight / 2 + 100;
                    
                    ctx.font = `bold ${Math.min(60, cellHeight * 0.6)}px Arial`;
                    ctx.fillText(i.toString(), x, y);
                }
            } else {
                // For large dice (d100), show range
                ctx.font = 'bold 120px Arial';
                ctx.fillText('1', 256, 200);
                ctx.font = 'bold 60px Arial';
                ctx.fillText('—', 256, 280);
                ctx.font = 'bold 120px Arial';
                ctx.fillText(faceCount.toString(), 256, 380);
            }
            
            const texture = new THREE.CanvasTexture(canvas);
            die.material.map = texture;
            die.material.needsUpdate = true;
        }
    });
}

function updateSingleFaceTexture(material, faceData, faceCount) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    
    // Clear canvas
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 256, 256);
    
    // Draw content based on type
    if (faceData.contentType === 'image' && faceData.imageData) {
        // Draw image
        const img = new Image();
        img.onload = () => {
            ctx.drawImage(img, 0, 0, 256, 256);
            const texture = new THREE.CanvasTexture(canvas);
            material.map = texture;
            material.needsUpdate = true;
        };
        img.onerror = () => {
            console.error('Failed to load image for face');
            // Fallback to text
            ctx.fillStyle = '#000000';
            ctx.font = 'bold 120px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(faceData.content || '?', 128, 128);
            const texture = new THREE.CanvasTexture(canvas);
            material.map = texture;
            material.needsUpdate = true;
        };
        img.src = faceData.imageData;
    } else {
        // Draw text or numbers
        ctx.fillStyle = '#000000';
        ctx.font = 'bold 120px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        
        if (faceCount === 6 && !isNaN(parseInt(faceData.content))) {
            // Draw dots for d6
            const num = parseInt(faceData.content);
            if (num >= 1 && num <= 6) {
                drawDots(ctx, num);
            } else {
                ctx.fillText(faceData.content || '?', 128, 128);
            }
        } else {
            // Draw numbers for other dice
            ctx.fillText(faceData.content || '?', 128, 128);
        }
        
        const texture = new THREE.CanvasTexture(canvas);
        material.map = texture;
        material.needsUpdate = true;
    }
}

function renderFacesList() {
    // Сохраняем текущий фильтр
    const currentFilter = elements.faceFilter.value.toLowerCase();
    
    elements.facesList.innerHTML = '';
    
    state.diceConfig.faces.forEach((face, index) => {
        const faceItem = document.createElement('div');
        faceItem.className = 'face-item';
        faceItem.dataset.index = index;
        
        const hasImage = face.contentType === 'image' && face.imageData;
        
        faceItem.innerHTML = `
            <label>Грань ${index + 1}</label>
            <div class="face-input-group">
                <div class="input-with-label">
                    <span class="input-hint">Текст грани:</span>
                    <input type="text" class="face-content" value="${face.content}" placeholder="Текст или число">
                </div>
                <div class="input-with-label">
                    <span class="input-hint">Или загрузите изображение:</span>
                    <div class="image-upload-group">
                        <input type="file" class="face-image" accept="image/*" style="display: none;">
                        <button class="btn-upload-image" type="button">📷 Загрузить фото</button>
                        ${hasImage ? '<button class="btn-remove-image" type="button">✕ Удалить</button>' : ''}
                    </div>
                    ${hasImage ? '<div class="image-preview"><img src="' + face.imageData + '" alt="Preview"></div>' : ''}
                </div>
                <div class="input-with-label">
                    <span class="input-hint">Шанс выпадения (%):</span>
                    <input type="number" class="face-probability" value="${face.probability.toFixed(1)}" 
                           min="0" max="100" step="0.1" placeholder="0-100">
                </div>
            </div>
        `;
        
        // Event listeners
        const contentInput = faceItem.querySelector('.face-content');
        const probInput = faceItem.querySelector('.face-probability');
        const imageInput = faceItem.querySelector('.face-image');
        const uploadBtn = faceItem.querySelector('.btn-upload-image');
        const removeBtn = faceItem.querySelector('.btn-remove-image');
        
        contentInput.addEventListener('input', (e) => {
            state.diceConfig.faces[index].content = e.target.value;
            // Если есть текст, убираем изображение
            if (e.target.value && state.diceConfig.faces[index].contentType === 'image') {
                state.diceConfig.faces[index].contentType = 'text';
                delete state.diceConfig.faces[index].imageData;
            }
            // Update dice textures in real-time
            updateDiceTextures();
        });
        
        probInput.addEventListener('input', (e) => {
            updateProbability(index, parseFloat(e.target.value), true); // true = не перерисовывать
        });
        
        // Загрузка изображения
        uploadBtn.addEventListener('click', () => {
            imageInput.click();
        });
        
        imageInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                // Проверка размера (макс 1MB)
                if (file.size > 1024 * 1024) {
                    alert('Изображение слишком большое! Максимум 1MB');
                    return;
                }
                
                const reader = new FileReader();
                reader.onload = (event) => {
                    state.diceConfig.faces[index].contentType = 'image';
                    state.diceConfig.faces[index].imageData = event.target.result;
                    state.diceConfig.faces[index].content = `Изображение ${index + 1}`;
                    
                    // Перерисовываем список и обновляем текстуры
                    renderFacesList();
                    updateDiceTextures();
                };
                reader.readAsDataURL(file);
            }
        });
        
        // Удаление изображения
        if (removeBtn) {
            removeBtn.addEventListener('click', () => {
                state.diceConfig.faces[index].contentType = 'text';
                delete state.diceConfig.faces[index].imageData;
                state.diceConfig.faces[index].content = String(index + 1);
                
                renderFacesList();
                updateDiceTextures();
            });
        }
        
        elements.facesList.appendChild(faceItem);
        
        // Применяем фильтр если он был
        if (currentFilter) {
            const text = `${index + 1} ${face.content}`.toLowerCase();
            if (!text.includes(currentFilter)) {
                faceItem.style.display = 'none';
            }
        }
    });
}

function updateProbability(changedIndex, newValue, skipRerender = false) {
    const faces = state.diceConfig.faces;
    const oldValue = faces[changedIndex].probability;
    const diff = newValue - oldValue;
    
    // Update changed face
    faces[changedIndex].probability = newValue;
    
    // Distribute difference among other faces
    const otherFaces = faces.filter((_, i) => i !== changedIndex);
    const totalOther = otherFaces.reduce((sum, f) => sum + f.probability, 0);
    
    if (totalOther > 0) {
        otherFaces.forEach(face => {
            const ratio = face.probability / totalOther;
            face.probability = Math.max(0, face.probability - diff * ratio);
        });
    }
    
    // Normalize to 100%
    const total = faces.reduce((sum, f) => sum + f.probability, 0);
    if (total > 0) {
        faces.forEach(face => {
            face.probability = (face.probability / total) * 100;
        });
    }
    
    // Re-render только если не skipRerender
    if (!skipRerender) {
        renderFacesList();
    } else {
        // Обновляем только значения в существующих полях
        const faceItems = elements.facesList.querySelectorAll('.face-item');
        faceItems.forEach((item, index) => {
            const probInput = item.querySelector('.face-probability');
            if (probInput && index !== changedIndex) {
                probInput.value = faces[index].probability.toFixed(1);
            }
        });
    }
}

function filterFaces() {
    const filter = elements.faceFilter.value.toLowerCase();
    const faceItems = elements.facesList.querySelectorAll('.face-item');
    
    faceItems.forEach(item => {
        const index = item.dataset.index;
        const face = state.diceConfig.faces[index];
        const text = `${parseInt(index) + 1} ${face.content}`.toLowerCase();
        
        if (text.includes(filter)) {
            item.style.display = 'block';
        } else {
            item.style.display = 'none';
        }
    });
}

async function saveConfig() {
    try {
        const response = await fetch(CONFIG.API_URL + '/user/config', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify({ diceConfig: state.diceConfig })
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('✅ Настройки сохранены!');
            
            // Если в мультиплеере и хост - отправляем изменения всем
            if (state.multiplayer.isInRoom && state.multiplayer.isHost) {
                broadcastDiceTypeChange();
            }
        } else {
            alert('❌ Ошибка сохранения');
        }
    } catch (error) {
        console.error('Save config error:', error);
        alert('❌ Ошибка сервера');
    }
}

// ============================================================================
// DICE ROLLING
// ============================================================================

async function performRoll() {
    elements.rollBtn.disabled = true;
    elements.rollBtn.textContent = '🎲 Бросаем...';
    
    try {
        const response = await fetch(CONFIG.API_URL + '/dice/roll', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${state.token}`
            },
            body: JSON.stringify({ diceConfig: state.diceConfig })
        });
        
        const data = await response.json();
        
        if (data.success) {
            // ВАЖНО: Сначала отправляем событие в мультиплеер ДО начала анимации
            // Это обеспечит синхронную анимацию у всех игроков
            if (state.multiplayer.isInRoom && state.multiplayer.socket) {
                state.multiplayer.socket.emit('roll_dice', {
                    roomCode: state.multiplayer.roomCode,
                    userId: state.userId,
                    username: state.username,
                    results: data.results,
                    sum: data.sum,
                    diceType: `d${state.diceConfig.faceCount}`,
                    diceCount: state.diceConfig.diceCount
                });
            }
            
            // Запускаем анимацию сразу после отправки события
            animateDiceRoll(data.results);
            
            setTimeout(() => {
                // Use server data directly - it's the source of truth
                addToHistory(data);
                
                elements.rollBtn.disabled = false;
                elements.rollBtn.textContent = '🎲 БРОСИТЬ';
            }, 2000);
        } else {
            // Если ошибка от сервера - разблокируем кнопку
            elements.rollBtn.disabled = false;
            elements.rollBtn.textContent = '🎲 БРОСИТЬ';
            alert('Ошибка броска: ' + (data.message || 'Неизвестная ошибка'));
        }
    } catch (error) {
        console.error('Roll error:', error);
        elements.rollBtn.disabled = false;
        elements.rollBtn.textContent = '🎲 БРОСИТЬ';
    }
}

function animateDiceRoll(results) {
    isRolling = true;
    
    // Enhanced rotation animation
    dice.forEach((die, index) => {
        const duration = 2000;
        const startTime = Date.now();
        
        // Random rotation for animation
        const randomRotX = Math.random() * Math.PI * 8;
        const randomRotY = Math.random() * Math.PI * 8;
        const randomRotZ = Math.random() * Math.PI * 4;
        
        function animate() {
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            if (progress < 1) {
                // Spinning animation
                die.rotation.x = randomRotX * progress;
                die.rotation.y = randomRotY * progress;
                die.rotation.z = randomRotZ * progress;
                requestAnimationFrame(animate);
            } else {
                // Stop at final position showing result
                const result = results[index];
                setDieToShowFace(die, result);
                
                if (index === dice.length - 1) {
                    isRolling = false;
                    // Reset camera view after animation completes
                    resetCameraView();
                }
            }
        }
        
        animate();
    });
}

function resetCameraView() {
    // Smoothly reset camera to front view
    if (!controls) return;
    
    const duration = 800; // 800ms for smooth transition
    const startTime = Date.now();
    
    // Store current camera position
    const startPosition = {
        x: camera.position.x,
        y: camera.position.y,
        z: camera.position.z
    };
    
    // Store current controls target
    const startTarget = {
        x: controls.target.x,
        y: controls.target.y,
        z: controls.target.z
    };
    
    // Calculate current distance from target
    const dx = camera.position.x - controls.target.x;
    const dy = camera.position.y - controls.target.y;
    const dz = camera.position.z - controls.target.z;
    const currentDistance = Math.sqrt(dx * dx + dy * dy + dz * dz);
    
    // Target position (front view) - keep same distance
    const endPosition = { x: 0, y: 0, z: currentDistance };
    const endTarget = { x: 0, y: 0, z: 0 };
    
    function animateCamera() {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / duration, 1);
        
        // Easing function for smooth animation
        const easeProgress = 1 - Math.pow(1 - progress, 3); // ease-out cubic
        
        if (progress < 1) {
            // Interpolate camera position
            camera.position.x = startPosition.x + (endPosition.x - startPosition.x) * easeProgress;
            camera.position.y = startPosition.y + (endPosition.y - startPosition.y) * easeProgress;
            camera.position.z = startPosition.z + (endPosition.z - startPosition.z) * easeProgress;
            
            // Interpolate controls target
            controls.target.x = startTarget.x + (endTarget.x - startTarget.x) * easeProgress;
            controls.target.y = startTarget.y + (endTarget.y - startTarget.y) * easeProgress;
            controls.target.z = startTarget.z + (endTarget.z - startTarget.z) * easeProgress;
            
            controls.update();
            requestAnimationFrame(animateCamera);
        } else {
            // Ensure final position is exact
            camera.position.set(endPosition.x, endPosition.y, endPosition.z);
            controls.target.set(endTarget.x, endTarget.y, endTarget.z);
            controls.update();
        }
    }
    
    animateCamera();
}

function getFaceNumberFromRotation(die) {
    // Determine which face is on top based on die rotation
    // This reads the actual visual state of the die
    
    const faceCount = die.userData.faceCount;
    
    if (faceCount !== 6 || !Array.isArray(die.material)) {
        // For non-d6 dice, we can't determine visually, return stored value
        return die.userData.lastRollResult || 1;
    }
    
    // For d6: Check which face is pointing up (+Y direction)
    // We need to check the die's rotation to determine which material face is on top
    
    // Create a vector pointing up in world space
    const upVector = new THREE.Vector3(0, 1, 0);
    
    // Create vectors for each face in local space
    const faceVectors = [
        new THREE.Vector3(1, 0, 0),   // Right face (material 0 = number 1)
        new THREE.Vector3(-1, 0, 0),  // Left face (material 1 = number 6)
        new THREE.Vector3(0, 1, 0),   // Top face (material 2 = number 2)
        new THREE.Vector3(0, -1, 0),  // Bottom face (material 3 = number 5)
        new THREE.Vector3(0, 0, 1),   // Front face (material 4 = number 3)
        new THREE.Vector3(0, 0, -1)   // Back face (material 5 = number 4)
    ];
    
    // Material array: [1, 6, 2, 5, 3, 4]
    const faceNumbers = [1, 6, 2, 5, 3, 4];
    
    // Transform each face vector by the die's rotation and find which is closest to up
    let maxDot = -Infinity;
    let topFaceIndex = 2; // Default to top face
    
    faceVectors.forEach((vec, index) => {
        const rotatedVec = vec.clone().applyEuler(die.rotation);
        const dot = rotatedVec.dot(upVector);
        if (dot > maxDot) {
            maxDot = dot;
            topFaceIndex = index;
        }
    });
    
    return faceNumbers[topFaceIndex];
}

function setDieToShowFace(die, faceNumber) {
    const faceCount = die.userData.faceCount;
    
    // CRITICAL MAPPING FOR D6:
    // Three.js BoxGeometry applies materials in this order:
    // Index 0 = Right face (+X)
    // Index 1 = Left face (-X)
    // Index 2 = Top face (+Y)
    // Index 3 = Bottom face (-Y)
    // Index 4 = Front face (+Z)
    // Index 5 = Back face (-Z)
    //
    // Our materials array is: [1, 6, 2, 5, 3, 4]
    // So the mapping is:
    // Right face (index 0) shows: 1
    // Left face (index 1) shows: 6
    // Top face (index 2) shows: 2
    // Bottom face (index 3) shows: 5
    // Front face (index 4) shows: 3
    // Back face (index 5) shows: 4
    //
    // To show number N on top, we need to rotate the cube so that
    // the face showing N ends up on top (+Y position)
    
    // For d6 with multiple materials, use precise rotation mapping
    if (faceCount === 6 && Array.isArray(die.material)) {
        // Reset rotation first
        die.rotation.set(0, 0, 0);
        
        // CORRECT MAPPING for Three.js BoxGeometry with materials [1, 6, 2, 5, 3, 4]
        // Materials order: [right, left, top, bottom, front, back]
        // Face numbers:    [1,     6,    2,   5,      3,     4]
        switch(faceNumber) {
            case 1:
                // Show 1 on top (material index 0 = right face)
                die.rotation.y = -Math.PI / 2;  // Rotate around Y axis
                break;
            case 2:
                // Show 2 on top (material index 2 = top face)
                die.rotation.x = Math.PI / 2;  
                break;
            case 3:
                // Show 3 on top (material index 4 = front face)
                die.rotation.set(0, 0, 0);  // Default position
                break;
            case 4:
                // Show 4 on top (material index 5 = back face)
                die.rotation.x = Math.PI;  
                break;
            case 5:
                // Show 5 on top (material index 3 = bottom face)
                die.rotation.x = -Math.PI / 2;  
                break;
            case 6:
                // Show 6 on top (material index 1 = left face)
                die.rotation.y = Math.PI / 2;  // Rotate around Y axis
                break;
            default:
                console.warn(`Invalid face number: ${faceNumber}`);
        }
    } else if (faceCount === 4) {
        // D4 (Tetrahedron) rotation mapping
        // Tetrahedron angle: arccos(1/3) ≈ 70.53° from vertical
        const tetraAngle = Math.acos(1/3); // ~1.2310 radians
        
        die.rotation.set(0, 0, 0);
        
        // D4 has 4 triangular faces
        switch(faceNumber) {
            case 1:
                die.rotation.x = tetraAngle;
                die.rotation.y = 0;
                break;
            case 2:
                die.rotation.x = tetraAngle;
                die.rotation.y = 2 * Math.PI / 3;
                break;
            case 3:
                die.rotation.x = tetraAngle;
                die.rotation.y = 4 * Math.PI / 3;
                break;
            case 4:
                die.rotation.x = 0;
                die.rotation.y = 0;
                break;
            default:
                console.warn(`Invalid d4 face number: ${faceNumber}`);
        }
    } else if (faceCount === 8) {
        // D8 (Octahedron) rotation mapping
        // Octahedron angle from horizontal: arctan(1/sqrt(2)) ≈ 35.26°
        const octaAngle = Math.atan(1 / Math.sqrt(2)); // ~0.6155 radians
        
        die.rotation.set(0, 0, 0);
        
        // D8 UV mapping: faces 1-4 top row, faces 5-8 bottom row
        // Each row has 4 faces around the Y axis (90° apart)
        switch(faceNumber) {
            case 1:
                die.rotation.x = octaAngle;
                die.rotation.y = Math.PI / 4;
                break;
            case 2:
                die.rotation.x = octaAngle;
                die.rotation.y = Math.PI / 4 + Math.PI / 2;
                break;
            case 3:
                die.rotation.x = octaAngle;
                die.rotation.y = Math.PI / 4 + Math.PI;
                break;
            case 4:
                die.rotation.x = octaAngle;
                die.rotation.y = Math.PI / 4 - Math.PI / 2;
                break;
            case 5:
                die.rotation.x = Math.PI - octaAngle;
                die.rotation.y = Math.PI / 4;
                break;
            case 6:
                die.rotation.x = Math.PI - octaAngle;
                die.rotation.y = Math.PI / 4 + Math.PI / 2;
                break;
            case 7:
                die.rotation.x = Math.PI - octaAngle;
                die.rotation.y = Math.PI / 4 + Math.PI;
                break;
            case 8:
                die.rotation.x = Math.PI - octaAngle;
                die.rotation.y = Math.PI / 4 - Math.PI / 2;
                break;
            default:
                console.warn(`Invalid d8 face number: ${faceNumber}`);
        }
    } else if (faceCount === 10) {
        // D10 (Dodecahedron) rotation mapping
        // Dodecahedron has pentagonal faces
        die.rotation.set(0, 0, 0);
        
        // D10 faces arranged in rows around Y axis
        // Angle between faces: 72° (360/5)
        const faceAngle = (2 * Math.PI) / 5; // 72 degrees
        const tiltAngle = Math.atan(2); // ~63.43° tilt for dodecahedron faces
        
        if (faceNumber <= 5) {
            // Top hemisphere faces (1-5)
            die.rotation.x = tiltAngle - Math.PI / 2;
            die.rotation.y = (faceNumber - 1) * faceAngle;
        } else {
            // Bottom hemisphere faces (6-10)
            die.rotation.x = Math.PI / 2 - tiltAngle + Math.PI;
            die.rotation.y = (faceNumber - 6) * faceAngle + faceAngle / 2;
        }
    } else {
        // For other dice (d4, d10, d12, d20, d100) with single material
        // Use a simple rotation based on the face number to create visual variety
        const angle = (faceNumber / faceCount) * Math.PI * 2;
        die.rotation.x = angle;
        die.rotation.y = angle * 0.7;
        die.rotation.z = angle * 0.5;
    }
}

function addToHistory(rollData, username = null) {
    // If in multiplayer, add username
    const isMultiplayer = state.multiplayer.isInRoom;
    const playerName = username || (isMultiplayer ? state.username : null);
    
    const historyItem = {
        results: rollData.results,
        sum: rollData.sum,
        timestamp: new Date().toLocaleTimeString(),
        diceType: rollData.diceType || `${state.diceConfig.diceCount}d${state.diceConfig.faceCount}`,
        username: playerName,
        isMultiplayer: isMultiplayer
    };
    
    state.rollHistory.unshift(historyItem);
    
    if (state.rollHistory.length > 20) {
        state.rollHistory = state.rollHistory.slice(0, 20);
    }
    
    // Сохраняем историю в localStorage
    saveHistoryToLocalStorage();
    
    renderHistory();
}

function saveHistoryToLocalStorage() {
    try {
        localStorage.setItem('rollHistory', JSON.stringify(state.rollHistory));
    } catch (error) {
        console.error('Error saving history:', error);
    }
}

function loadHistoryFromLocalStorage() {
    try {
        const savedHistory = localStorage.getItem('rollHistory');
        if (savedHistory) {
            state.rollHistory = JSON.parse(savedHistory);
            renderHistory();
        }
    } catch (error) {
        console.error('Error loading history:', error);
        state.rollHistory = [];
    }
}

function renderHistory() {
    if (state.rollHistory.length === 0) {
        elements.historyList.innerHTML = '<p class="empty-message">Пока нет бросков</p>';
        return;
    }
    
    elements.historyList.innerHTML = '';
    
    state.rollHistory.forEach(item => {
        const historyItem = document.createElement('div');
        historyItem.className = 'history-item';
        
        if (item.isMultiplayer) {
            historyItem.classList.add('multiplayer');
        }
        
        // Show username if available
        const usernameDisplay = item.username ? `<span class="player-name">${item.username}</span>` : '';
        
        // Format results with better styling
        const resultsDisplay = `<span class="roll-results">[${item.results.join(', ')}]</span>`;
        const sumDisplay = `<span class="roll-sum">${item.sum}</span>`;
        
        historyItem.innerHTML = `
            <div class="roll-info">
                ${usernameDisplay}
                <span>🎲 ${item.diceType}</span>
                <span>=</span>
                ${sumDisplay}
                ${resultsDisplay}
            </div>
            <div class="timestamp">⏰ ${item.timestamp}</div>
        `;
        
        elements.historyList.appendChild(historyItem);
    });
}

// ============================================================================
// MULTIPLAYER FUNCTIONS
// ============================================================================

function initSocket() {
    if (state.multiplayer.socket) {
        return; // Already connected
    }
    
    console.log('🔌 Connecting to WebSocket...');
    state.multiplayer.socket = io('http://127.0.0.1:5000');
    
    // Connection events
    state.multiplayer.socket.on('connect', () => {
        console.log('✅ WebSocket connected');
    });
    
    state.multiplayer.socket.on('disconnect', (reason) => {
        console.log('❌ WebSocket disconnected:', reason);
        // Не показываем сообщение если это нормальное отключение
        // Socket.IO автоматически переподключится
        if (reason === 'io server disconnect' || reason === 'io client disconnect') {
            // Сервер или клиент намеренно отключились
            if (state.multiplayer.isInRoom) {
                updateMultiplayerStatus('Отключено', false);
            }
        }
        // Для других причин (потеря сети) Socket.IO сам переподключится
    });
    
    state.multiplayer.socket.on('reconnect', (attemptNumber) => {
        console.log('✅ WebSocket reconnected after', attemptNumber, 'attempts');
        if (state.multiplayer.isInRoom && state.multiplayer.roomCode) {
            // Rejoin room after reconnection
            state.multiplayer.socket.emit('rejoin_room', {
                roomCode: state.multiplayer.roomCode,
                userId: state.userId,
                username: state.username
            });
            
            updateMultiplayerStatus(`Комната: ${state.multiplayer.roomCode}`, true);
        }
    });
    
    state.multiplayer.socket.on('error', (data) => {
        console.error('❌ Socket error:', data);
        // Не показываем alert - только логируем в консоль
        // Критические ошибки будут обработаны в конкретных обработчиках событий
    });
    
    state.multiplayer.socket.on('connect_error', (error) => {
        console.error('❌ Connection error:', error.message);
        // Не показываем alert - Socket.IO автоматически попытается переподключиться
        // Пользователь не должен видеть технические детали
    });
    
    // Room events
    state.multiplayer.socket.on('user_joined', (data) => {
        console.log('👤 User joined:', data.username);
        state.multiplayer.participants = data.participants;
        updateParticipantsList();
        
        // Add notification to history
        addMultiplayerNotification(`${data.username} присоединился к комнате`);
    });
    
    state.multiplayer.socket.on('user_left', (data) => {
        console.log('👤 User left:', data.username);
        
        // Remove from participants list
        state.multiplayer.participants = state.multiplayer.participants.filter(
            p => p.userId !== data.userId
        );
        updateParticipantsList();
        
        // Add notification to history
        addMultiplayerNotification(`${data.username} покинул комнату`);
    });
    
    // Dice roll events
    state.multiplayer.socket.on('dice_rolled', (data) => {
        console.log('🎲 Dice rolled by:', data.username, data.results);
        
        // Запускаем анимацию для ВСЕХ игроков (кроме того кто бросал, у него уже запущена)
        if (data.userId !== state.userId) {
            // Блокируем кнопку броска и показываем кто бросает
            elements.rollBtn.disabled = true;
            elements.rollBtn.textContent = `🎲 Бросает: ${data.username}`;
            
            if (data.triggerAnimation) {
                // Trigger dice animation for other players' rolls
                animateDiceRoll(data.results);
                
                // Добавляем в историю после анимации (через 2 секунды)
                setTimeout(() => {
                    addMultiplayerRollToHistory(data);
                    // Разблокируем кнопку
                    elements.rollBtn.disabled = false;
                    elements.rollBtn.textContent = '🎲 БРОСИТЬ';
                }, 2000);
            } else {
                // Если анимация не нужна, добавляем в историю сразу
                addMultiplayerRollToHistory(data);
                // Разблокируем кнопку
                elements.rollBtn.disabled = false;
                elements.rollBtn.textContent = '🎲 БРОСИТЬ';
            }
        }
    });
    
    // Dice type change events
    state.multiplayer.socket.on('dice_type_changed', (data) => {
        console.log('🎲 Dice type changed by:', data.changedBy, data.diceType);
        
        // ВАЖНО: Не применяем изменения если это мы сами их отправили
        // Хост уже применил изменения локально, не нужно их перезаписывать
        if (data.changedBy === state.username) {
            console.log('⏭️ Skipping own changes');
            return;
        }
        
        // Update local dice configuration (только для других участников)
        if (data.diceConfig) {
            // Если есть полная конфигурация, используем её
            updateFullDiceConfigFromMultiplayer(data.diceConfig, data.changedBy);
        } else {
            // Иначе используем только тип и количество
            updateDiceTypeFromMultiplayer(data.diceType, data.diceCount);
        }
        
        // Уведомление убрано - не спамим историю
    });
}

function createRoom() {
    // Защита от повторного создания
    if (state.multiplayer.isInRoom) {
        alert('Вы уже находитесь в комнате!');
        return;
    }
    
    if (!state.multiplayer.socket) {
        initSocket();
    }
    
    console.log('🎮 Creating room...');
    
    // Блокируем кнопку на время создания
    elements.createRoomBtn.disabled = true;
    elements.createRoomBtn.textContent = 'Создаем...';
    
    state.multiplayer.socket.emit('create_room', {
        userId: state.userId,
        username: state.username
    });
    
    state.multiplayer.socket.once('room_created', (data) => {
        // Разблокируем кнопку
        elements.createRoomBtn.disabled = false;
        elements.createRoomBtn.textContent = '🎮 Создать комнату';
        
        if (data.success) {
            console.log('✅ Room created:', data.roomCode);
            state.multiplayer.isInRoom = true;
            state.multiplayer.roomCode = data.roomCode;
            state.multiplayer.isHost = true;
            state.multiplayer.shareLink = data.shareLink;
            
            // Очищаем историю при создании комнаты
            state.rollHistory = [];
            localStorage.removeItem('rollHistory');
            renderHistory();
            
            // Save to localStorage for reconnection
            localStorage.setItem('currentRoomCode', data.roomCode);
            localStorage.setItem('isRoomHost', 'true');
            
            // Update URL without reload
            window.history.pushState({}, '', `?room=${data.roomCode}`);
            
            updateMultiplayerUI();
            updateMultiplayerStatus(`Комната: ${data.roomCode}`, true);
            
            // Show share link notification
            alert(`✅ Комната создана!\n\nКод: ${data.roomCode}\n\nСсылка скопирована в буфер обмена!`);
            copyToClipboard(data.shareLink);
        }
    });
}

function joinRoom() {
    const roomCode = elements.joinRoomInput.value.trim().toUpperCase();
    
    if (!roomCode) {
        alert('Введите код комнаты');
        return;
    }
    
    // Защита от повторного входа
    if (state.multiplayer.isInRoom) {
        alert('Вы уже находитесь в комнате! Сначала выйдите из текущей.');
        return;
    }
    
    if (!state.multiplayer.socket) {
        initSocket();
    }
    
    console.log('🚪 Joining room:', roomCode);
    
    // Блокируем кнопку на время входа
    elements.joinRoomBtn.disabled = true;
    elements.joinRoomBtn.textContent = 'Входим...';
    
    state.multiplayer.socket.emit('join_room', {
        roomCode: roomCode,
        userId: state.userId,
        username: state.username
    });
    
    state.multiplayer.socket.once('room_joined', (data) => {
        // Разблокируем кнопку
        elements.joinRoomBtn.disabled = false;
        elements.joinRoomBtn.textContent = '🚪 Войти';
        
        if (data.success) {
            console.log('✅ Joined room:', roomCode);
            state.multiplayer.isInRoom = true;
            state.multiplayer.roomCode = roomCode;
            
            // Use isHost from server response
            state.multiplayer.isHost = data.isHost || false;
            state.multiplayer.participants = data.participants;
            
            console.log('🔑 Is host:', state.multiplayer.isHost);
            
            // Очищаем историю при входе в комнату
            state.rollHistory = [];
            localStorage.removeItem('rollHistory');
            renderHistory();
            
            // Save to localStorage for reconnection
            localStorage.setItem('currentRoomCode', roomCode);
            localStorage.setItem('isRoomHost', state.multiplayer.isHost.toString());
            
            // Update URL without reload
            window.history.pushState({}, '', `?room=${roomCode}`);
            
            updateMultiplayerUI();
            updateMultiplayerStatus(`Комната: ${roomCode}`, true);
            elements.joinRoomInput.value = '';
        }
    });
}

function leaveRoom() {
    if (!state.multiplayer.isInRoom) return;
    
    console.log('🚪 Leaving room:', state.multiplayer.roomCode);
    
    state.multiplayer.socket.emit('leave_room', {
        roomCode: state.multiplayer.roomCode,
        userId: state.userId
    });
    
    // Clear localStorage
    localStorage.removeItem('currentRoomCode');
    localStorage.removeItem('isRoomHost');
    localStorage.removeItem('rollHistory'); // Очищаем историю при выходе
    
    // Clear URL
    window.history.pushState({}, '', '/');
    
    // Reset multiplayer state
    state.multiplayer.isInRoom = false;
    state.multiplayer.roomCode = null;
    state.multiplayer.isHost = false;
    state.multiplayer.participants = [];
    
    // Clear roll history
    state.rollHistory = [];
    renderHistory();
    
    // Разблокируем кнопку броска на случай если выходим во время броска
    elements.rollBtn.disabled = false;
    elements.rollBtn.textContent = '🎲 БРОСИТЬ';
    
    updateMultiplayerUI();
    updateMultiplayerStatus('Одиночная игра', false);
}

function copyRoomLink() {
    if (state.multiplayer.shareLink) {
        copyToClipboard(state.multiplayer.shareLink);
        alert('✅ Ссылка скопирована в буфер обмена!');
    }
}

function copyToClipboard(text) {
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text);
    } else {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
    }
}

function updateMultiplayerUI() {
    if (state.multiplayer.isInRoom) {
        // Hide controls, show room info
        elements.multiplayerControls.classList.add('hidden');
        elements.roomInfo.classList.remove('hidden');
        
        // Show toggle button
        elements.togglePanelBtn.classList.remove('hidden');
        
        // Display room code
        elements.roomCodeDisplay.textContent = state.multiplayer.roomCode;
        
        // Update participants
        updateParticipantsList();
        
        // Enable/disable dice controls based on host status
        updateDiceControlsAccess();
        
        // Restore panel state from session storage
        const panelCollapsed = sessionStorage.getItem('multiplayerPanelCollapsed') === 'true';
        if (panelCollapsed) {
            elements.multiplayerPanel.classList.add('collapsed');
            elements.togglePanelBtn.textContent = '▲';
        }
    } else {
        // Show controls, hide room info
        elements.multiplayerControls.classList.remove('hidden');
        elements.roomInfo.classList.add('hidden');
        
        // Hide toggle button
        elements.togglePanelBtn.classList.add('hidden');
        
        // Enable all controls when not in room
        enableDiceControls();
    }
}

function toggleMultiplayerPanel() {
    const isCollapsed = elements.multiplayerPanel.classList.toggle('collapsed');
    
    // Update button icon
    elements.togglePanelBtn.textContent = isCollapsed ? '▲' : '▼';
    
    // Save state to session storage
    sessionStorage.setItem('multiplayerPanelCollapsed', isCollapsed);
}

function updateDiceControlsAccess() {
    console.log('🔑 updateDiceControlsAccess - isHost:', state.multiplayer.isHost, 'isInRoom:', state.multiplayer.isInRoom);
    
    // Только хост может менять настройки в мультиплеере
    if (state.multiplayer.isHost) {
        console.log('✅ Enabling dice controls for host');
        enableDiceControls();
        // Убираем подсказки
        elements.diceCount.title = '';
        elements.faceCount.title = '';
        elements.customFaceCount.title = '';
    } else {
        console.log('❌ Disabling dice controls for non-host');
        disableDiceControls();
    }
}

function enableDiceControls() {
    elements.diceCount.disabled = false;
    elements.faceCount.disabled = false;
    elements.customFaceCount.disabled = false;
    
    // Remove disabled styling
    elements.diceCount.style.opacity = '1';
    elements.faceCount.style.opacity = '1';
    elements.customFaceCount.style.opacity = '1';
    elements.diceCount.style.cursor = 'pointer';
    elements.faceCount.style.cursor = 'pointer';
    elements.customFaceCount.style.cursor = 'pointer';
}

function disableDiceControls() {
    elements.diceCount.disabled = true;
    elements.faceCount.disabled = true;
    elements.customFaceCount.disabled = true;
    
    // Add disabled styling
    elements.diceCount.style.opacity = '0.5';
    elements.faceCount.style.opacity = '0.5';
    elements.customFaceCount.style.opacity = '0.5';
    elements.diceCount.style.cursor = 'not-allowed';
    elements.faceCount.style.cursor = 'not-allowed';
    elements.customFaceCount.style.cursor = 'not-allowed';
    
    // Add tooltip
    elements.diceCount.title = 'Настройки нельзя менять во время игры';
    elements.faceCount.title = 'Настройки нельзя менять во время игры';
    elements.customFaceCount.title = 'Настройки нельзя менять во время игры';
}

function updateMultiplayerStatus(text, connected) {
    elements.statusText.textContent = text;
    const indicator = elements.multiplayerStatus.querySelector('.status-indicator');
    
    if (connected) {
        indicator.classList.add('connected');
    } else {
        indicator.classList.remove('connected');
    }
}

function updateParticipantsList() {
    elements.participantsList.innerHTML = '';
    elements.participantCount.textContent = state.multiplayer.participants.length;
    
    state.multiplayer.participants.forEach(participant => {
        const item = document.createElement('div');
        item.className = 'participant-item';
        
        if (participant.userId === state.userId) {
            item.classList.add('you');
        }
        
        // Check if host (first participant is always host)
        const isHost = participant.userId === state.multiplayer.participants[0]?.userId;
        if (isHost) {
            item.classList.add('host');
            item.innerHTML = `
                ${participant.username}
                <span class="host-badge">👑 Host</span>
            `;
        } else {
            item.textContent = participant.username;
        }
        
        elements.participantsList.appendChild(item);
    });
}

function broadcastDiceTypeChange() {
    if (!state.multiplayer.socket || !state.multiplayer.isInRoom || !state.multiplayer.isHost) {
        return;
    }
    
    const diceType = `d${state.diceConfig.faceCount}`;
    const diceCount = state.diceConfig.diceCount;
    
    console.log('📡 Broadcasting dice type change:', diceCount, diceType);
    
    state.multiplayer.socket.emit('change_dice_type', {
        roomCode: state.multiplayer.roomCode,
        userId: state.userId,
        diceType: diceType,
        diceCount: diceCount,
        diceConfig: state.diceConfig  // Отправляем полную конфигурацию
    });
}

function updateFullDiceConfigFromMultiplayer(diceConfig, changedBy) {
    console.log('🔄 Updating full dice config from multiplayer:', diceConfig);
    
    // Обновляем полную конфигурацию
    state.diceConfig = JSON.parse(JSON.stringify(diceConfig)); // Deep copy
    
    // Update UI
    elements.diceCount.value = diceConfig.diceCount;
    
    const faceCount = diceConfig.faceCount;
    const standardTypes = [4, 6, 8, 10, 12, 20, 100];
    
    if (standardTypes.includes(faceCount)) {
        elements.faceCount.value = faceCount;
        elements.customFaceGroup.style.display = 'none';
    } else {
        elements.faceCount.value = 'custom';
        elements.customFaceCount.value = faceCount;
        elements.customFaceGroup.style.display = 'block';
    }
    
    // Render faces list with new configuration
    renderFacesList();
    
    // Recreate dice with new geometry and textures
    createDice();
    updateDiceTextures();
    
    console.log('✅ Full dice config updated from multiplayer');
}

function updateDiceTypeFromMultiplayer(diceType, diceCount) {
    // Extract face count from dice type (e.g., "d20" -> 20)
    const faceCount = parseInt(diceType.substring(1));
    
    console.log('🔄 Updating dice type from multiplayer:', diceCount, diceType);
    
    // Update state
    state.diceConfig.diceCount = diceCount;
    state.diceConfig.faceCount = faceCount;
    
    // Update UI selectors
    elements.diceCount.value = diceCount;
    
    // Check if it's a standard dice type or custom
    const standardTypes = [4, 6, 8, 10, 12, 20, 100];
    if (standardTypes.includes(faceCount)) {
        elements.faceCount.value = faceCount;
        elements.customFaceGroup.style.display = 'none';
    } else {
        elements.faceCount.value = 'custom';
        elements.customFaceCount.value = faceCount;
        elements.customFaceGroup.style.display = 'block';
    }
    
    // Reinitialize faces
    state.diceConfig.faces = [];
    initializeFaces();
    renderFacesList();
    
    // Recreate dice with new geometry immediately
    createDice();
    
    console.log('✅ Dice updated from multiplayer sync');
}

function addMultiplayerNotification(message) {
    const historyItem = document.createElement('div');
    historyItem.className = 'history-item multiplayer';
    historyItem.innerHTML = `
        <div class="roll-info">ℹ️ ${message}</div>
        <div class="timestamp">${new Date().toLocaleTimeString()}</div>
    `;
    
    elements.historyList.insertBefore(historyItem, elements.historyList.firstChild);
}

function addMultiplayerRollToHistory(rollData) {
    // Use unified history function
    const diceType = rollData.diceCount ? `${rollData.diceCount}${rollData.diceType}` : rollData.diceType;
    
    addToHistory({
        results: rollData.results,
        sum: rollData.sum,
        diceType: diceType
    }, rollData.username);
}

// ============================================================================
// START APP
// ============================================================================

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}


// ============================================================================
// RESIZE HANDLES
// ============================================================================

function initResizeHandles() {
    // Resize handles отключены - используем фиксированные размеры панелей
    console.log('ℹ️ Resize handles disabled - using fixed panel sizes');
}


// ============================================================================
// HISTORY MANAGEMENT
// ============================================================================

function clearHistory() {
    if (confirm('Вы уверены, что хотите очистить всю историю бросков?')) {
        state.rollHistory = [];
        localStorage.removeItem('rollHistory');
        renderHistory();
        console.log('✅ История очищена');
    }
}

// ============================================================================
// DICE SYNCHRONIZATION
// ============================================================================

function syncDiceWithConfig() {
    // Синхронизируем кубики в сцене с текущей конфигурацией
    if (dice.length > 0 && state.diceConfig.faces.length > 0) {
        console.log('🔄 Синхронизация кубиков с конфигурацией...');
        
        // Обновляем текстуры кубиков
        if (typeof updateDiceTextures === 'function') {
            updateDiceTextures();
            console.log('✅ Текстуры кубиков обновлены');
        }
        
        // Пересоздаём кубики если нужно
        if (typeof createDice === 'function' && dice.length !== state.diceConfig.diceCount) {
            createDice();
            console.log('✅ Кубики пересозданы');
        }
        
        console.log('✅ Кубики синхронизированы');
    }
}
