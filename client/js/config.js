// Configuration file for easy production deployment
// Update SERVER_URL to your deployed backend URL

const CONFIG = {
    // For local development
    // SERVER_URL: 'http://localhost:3000',
    
    // For production - update this to your deployed backend URL
    // Example: 'https://your-backend.onrender.com'
    SERVER_URL: 'http://localhost:3000',
    
    DICE_TYPES: {
        'd4': 4,
        'd6': 6,
        'd10': 10,
        'd20': 20,
        'd100': 100
    }
};
