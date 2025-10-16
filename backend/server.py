from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Settings
SECRET_KEY = os.environ.get('JWT_SECRET', 'silkhub-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

security = HTTPBearer()

# Models
class AdminLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class GameCreate(BaseModel):
    name: str
    logoUrl: str
    bannerUrl: str
    description: str
    downloadLink: str
    status: str = "draft"  # "draft" or "published"

class Game(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    logoUrl: str
    bannerUrl: str
    description: str
    downloadLink: str
    status: str
    downloadCount: int = 0
    createdAt: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class GameUpdate(BaseModel):
    name: Optional[str] = None
    logoUrl: Optional[str] = None
    bannerUrl: Optional[str] = None
    description: Optional[str] = None
    downloadLink: Optional[str] = None
    status: Optional[str] = None

# Helper functions
def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_token(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")
        return username
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token")

# Initialize admin user on startup
@app.on_event("startup")
async def startup_event():
    # Check if admin exists
    admin = await db.admins.find_one({"username": "kat911"})
    if not admin:
        # Create default admin
        hashed_password = bcrypt.hashpw("kat911".encode('utf-8'), bcrypt.gensalt())
        await db.admins.insert_one({
            "username": "kat911",
            "password": hashed_password.decode('utf-8')
        })
        logger.info("Admin user created")

# Auth endpoints
@api_router.post("/auth/login", response_model=Token)
async def login(credentials: AdminLogin):
    admin = await db.admins.find_one({"username": credentials.username})
    if not admin:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    
    # Verify password
    if not bcrypt.checkpw(credentials.password.encode('utf-8'), admin['password'].encode('utf-8')):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid credentials")
    
    # Create token
    access_token = create_access_token(data={"sub": credentials.username})
    return {"access_token": access_token, "token_type": "bearer"}

# Game endpoints
@api_router.post("/games", response_model=Game)
async def create_game(game: GameCreate, username: str = Depends(verify_token)):
    game_obj = Game(**game.model_dump())
    doc = game_obj.model_dump()
    doc['createdAt'] = doc['createdAt'].isoformat()
    await db.games.insert_one(doc)
    return game_obj

@api_router.get("/games", response_model=List[Game])
async def get_all_games(username: str = Depends(verify_token)):
    games = await db.games.find({}, {"_id": 0}).to_list(1000)
    for game in games:
        if isinstance(game['createdAt'], str):
            game['createdAt'] = datetime.fromisoformat(game['createdAt'])
    return games

@api_router.get("/games/published", response_model=List[Game])
async def get_published_games(search: Optional[str] = None):
    query = {"status": "published"}
    if search:
        query["name"] = {"$regex": search, "$options": "i"}
    
    games = await db.games.find(query, {"_id": 0}).to_list(1000)
    for game in games:
        if isinstance(game['createdAt'], str):
            game['createdAt'] = datetime.fromisoformat(game['createdAt'])
    return games

@api_router.get("/games/{game_id}", response_model=Game)
async def get_game(game_id: str):
    game = await db.games.find_one({"id": game_id}, {"_id": 0})
    if not game:
        raise HTTPException(status_code=404, detail="Game not found")
    if isinstance(game['createdAt'], str):
        game['createdAt'] = datetime.fromisoformat(game['createdAt'])
    return game

@api_router.put("/games/{game_id}", response_model=Game)
async def update_game(game_id: str, game_update: GameUpdate, username: str = Depends(verify_token)):
    existing_game = await db.games.find_one({"id": game_id})
    if not existing_game:
        raise HTTPException(status_code=404, detail="Game not found")
    
    update_data = {k: v for k, v in game_update.model_dump().items() if v is not None}
    if update_data:
        await db.games.update_one({"id": game_id}, {"$set": update_data})
    
    updated_game = await db.games.find_one({"id": game_id}, {"_id": 0})
    if isinstance(updated_game['createdAt'], str):
        updated_game['createdAt'] = datetime.fromisoformat(updated_game['createdAt'])
    return updated_game

@api_router.delete("/games/{game_id}")
async def delete_game(game_id: str, username: str = Depends(verify_token)):
    result = await db.games.delete_one({"id": game_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Game not found")
    return {"message": "Game deleted successfully"}

@api_router.post("/games/{game_id}/download")
async def increment_download(game_id: str):
    result = await db.games.update_one(
        {"id": game_id},
        {"$inc": {"downloadCount": 1}}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Game not found")
    return {"message": "Download count updated"}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()