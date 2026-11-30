from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

import config
from auth import get_current_user
from db import get_db
from models import Note, User
from services.rate_limit import RateLimiter

router = APIRouter(prefix="/notes", tags=["notes"], dependencies=[Depends(RateLimiter(config.RATE_LIMIT_NOTES))])


class NoteIn(BaseModel):
    title: str = Field("", max_length=200)
    content: str = Field("", max_length=20000)
    code: str | None = Field(None, max_length=config.MAX_CODE_LENGTH)
    language: Literal["python", "java", "cpp"] | None = None


class NoteOut(BaseModel):
    model_config = {"from_attributes": True}

    id: int
    title: str
    content: str
    code: str | None
    language: str | None
    created_at: str
    updated_at: str

    @classmethod
    def from_note(cls, n: Note) -> "NoteOut":
        return cls(
            id=n.id,
            title=n.title,
            content=n.content,
            code=n.code,
            language=n.language,
            created_at=n.created_at.isoformat(),
            updated_at=n.updated_at.isoformat(),
        )


def _owned_note(note_id: int, user: User, db: Session) -> Note:
    note = db.query(Note).filter(Note.id == note_id, Note.user_id == user.id).first()
    if not note:
        # 404, а не 403 — не подтверждаем даже факт существования чужой заметки
        raise HTTPException(status_code=404, detail="Заметка не найдена")
    return note


@router.get("", response_model=list[NoteOut])
def list_notes(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    notes = db.query(Note).filter(Note.user_id == user.id).order_by(Note.updated_at.desc()).all()
    return [NoteOut.from_note(n) for n in notes]


@router.post("", response_model=NoteOut)
def create_note(req: NoteIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    note = Note(user_id=user.id, **req.model_dump())
    db.add(note)
    db.commit()
    db.refresh(note)
    return NoteOut.from_note(note)


@router.put("/{note_id}", response_model=NoteOut)
def update_note(note_id: int, req: NoteIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    note = _owned_note(note_id, user, db)
    for key, value in req.model_dump().items():
        setattr(note, key, value)
    db.commit()
    db.refresh(note)
    return NoteOut.from_note(note)


@router.delete("/{note_id}")
def delete_note(note_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    note = _owned_note(note_id, user, db)
    db.delete(note)
    db.commit()
    return {"ok": True}
