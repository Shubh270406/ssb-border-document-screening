from typing import Optional, List, Any
from pydantic import BaseModel, ConfigDict

class LoginRequest(BaseModel):
    badge_id: str
    password: str

class CheckpointSwitchRequest(BaseModel):
    checkpoint_id: str
    badge_id: Optional[str] = None

class UserResponse(BaseModel):
    id: str
    badge_id: str
    full_name: str
    role: str
    checkpoint_id: Optional[str] = None
    checkpoint_location: Optional[str] = "Raxaul Checkpoint"
    assigned_checkpoints: Optional[List[Any]] = []
    status: Optional[str] = "ACTIVE"

    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse
