from typing import List, Optional
from pydantic import BaseModel, ConfigDict
from datetime import datetime
from fastapi import APIRouter, Depends, Query, HTTPException, status
from sqlalchemy.orm import Session
from app.core.database import get_db
from app.db.models import BlacklistedDocument, ReferenceDocument, Officer
from app.api.deps import get_current_user, require_roles

router = APIRouter()
blacklist_admin_guard = require_roles(["ADMIN"])

class BlacklistCreateRequest(BaseModel):
    document_type: str  # 'PASSPORT', 'AADHAAR', 'DRIVING_LICENCE'
    document_number: str
    holder_name: Optional[str] = None
    reason: str

class BlacklistResponse(BaseModel):
    id: str
    document_type: str
    document_number: str
    holder_name: Optional[str] = None
    reason: str
    flagged_at: datetime

    model_config = ConfigDict(from_attributes=True)

class ReferenceDocumentResponse(BaseModel):
    id: str
    document_type: str
    document_number: str
    holder_name: Optional[str] = None
    date_of_birth: Optional[str] = None
    issue_date: Optional[str] = None
    expiry_date: Optional[str] = None
    status: str
    reason: Optional[str] = None
    source_type: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)



@router.get("/blacklist", response_model=List[BlacklistResponse])
def get_blacklisted_documents(
    doc_type: Optional[str] = Query(None),
    query: Optional[str] = Query(None),
    limit: int = 50,
    current_user: Officer = Depends(blacklist_admin_guard),
    db: Session = Depends(get_db)
):
    """
    Returns lookout/blacklist documents.
    Strictly restricted to authenticated personnel holding ADMIN role.
    """
    q = db.query(BlacklistedDocument)
    if doc_type:
        q = q.filter(BlacklistedDocument.document_type == doc_type.upper())
    if query:
        search = f"%{query}%"
        q = q.filter(
            (BlacklistedDocument.document_number.ilike(search)) |
            (BlacklistedDocument.holder_name.ilike(search))
        )
    return q.order_by(BlacklistedDocument.flagged_at.desc()).limit(limit).all()

@router.post("/blacklist", response_model=BlacklistResponse, status_code=status.HTTP_201_CREATED)
def add_blacklisted_document(
    req: BlacklistCreateRequest,
    current_user: Officer = Depends(blacklist_admin_guard),
    db: Session = Depends(get_db)
):
    clean_num = req.document_number.strip().replace(" ", "").replace("-", "")
    existing = db.query(BlacklistedDocument).filter(
        BlacklistedDocument.document_number == clean_num
    ).first()

    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Document #{clean_num} is already registered in the reference blacklist."
        )

    new_entry = BlacklistedDocument(
        document_type=req.document_type.upper(),
        document_number=clean_num,
        holder_name=req.holder_name,
        reason=req.reason
    )
    db.add(new_entry)
    db.commit()
    db.refresh(new_entry)
    return new_entry


@router.get("/documents", response_model=List[ReferenceDocumentResponse])
def get_reference_documents(
    doc_type: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    query: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    current_user: Officer = Depends(require_roles(["ADMIN"])),
    db: Session = Depends(get_db)
):
    """
    Returns synthetic benchmark reference documents.
    Strictly restricted to authenticated personnel holding ADMIN role.
    """
    q = db.query(ReferenceDocument)
    if doc_type:
        q = q.filter(ReferenceDocument.document_type == doc_type.upper())
    if status:
        q = q.filter(ReferenceDocument.status == status.upper())
    if query:
        search = f"%{query}%"
        q = q.filter(
            (ReferenceDocument.document_number.ilike(search)) |
            (ReferenceDocument.holder_name.ilike(search)) |
            (ReferenceDocument.reason.ilike(search))
        )
    return q.order_by(ReferenceDocument.created_at.desc()).limit(limit).all()

