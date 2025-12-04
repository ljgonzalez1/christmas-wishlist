from typing import Optional, List
import os
import random

from fastapi import FastAPI, HTTPException, status, Query, Depends
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field, HttpUrl

from sqlalchemy import (
    create_engine,
    Column,
    Integer,
    String,
    Text,
    ForeignKey,
)
from sqlalchemy.orm import (
    declarative_base,
    relationship,
    sessionmaker,
    Session,
)


# -------------------------------------------------------------------
# Configuración principal de la app
# -------------------------------------------------------------------

app = FastAPI(
    title="Navidad API",
    version="1.0.0",
    description="API pública para webapp de regalos de Navidad",
)

API_PREFIX = "/api/v1"

# -------------------------------------------------------------------
# CORS - abierto para desarrollo
# -------------------------------------------------------------------

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],      # en desarrollo, acceso desde cualquier origen
    allow_credentials=False,  # debe ser False si allow_origins=["*"]
    allow_methods=["*"],
    allow_headers=["*"],
)

# -------------------------------------------------------------------
# Configuración SQLAlchemy / PostgreSQL
# -------------------------------------------------------------------

POSTGRES_USER = "postgres_usr"
POSTGRES_PASSWORD = "postgresql_pass"
POSTGRES_DB = "postgresql_db"
POSTGRES_HOST = "127.0.0.1"
POSTGRES_PORT = 5432

DATABASE_URL = (
    f"postgresql+psycopg2://{POSTGRES_USER}:{POSTGRES_PASSWORD}"
    f"@{POSTGRES_HOST}:{POSTGRES_PORT}/{POSTGRES_DB}"
)

engine = create_engine(DATABASE_URL, future=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, future=True)
Base = declarative_base()

# -------------------------------------------------------------------
# Modelos ORM (SQLAlchemy)
# -------------------------------------------------------------------

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)  # UID en rango 1532–159622
    name = Column(String(200), nullable=False, unique=True, index=True)
    budget = Column(Integer, nullable=False, default=0)

    gifts = relationship(
        "Gift",
        back_populates="user",
        cascade="all, delete-orphan",
        foreign_keys="Gift.uid",
    )
    external_gifts = relationship(
        "ExternalGift",
        back_populates="user",
        cascade="all, delete-orphan",
        foreign_keys="ExternalGift.uid",
    )


class Gift(Base):
    __tablename__ = "gifts"

    id = Column(Integer, primary_key=True, index=True)
    uid = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    name = Column(String(200), nullable=False)
    location = Column(String(300), nullable=True)
    link = Column(String, nullable=True)
    image_webp_base64 = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    price = Column(Integer, nullable=True)
    taken_by_uid = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)

    user = relationship("User", foreign_keys=[uid], back_populates="gifts")
    taken_by = relationship("User", foreign_keys=[taken_by_uid])


class ExternalGift(Base):
    __tablename__ = "external_gifts"

    id = Column(Integer, primary_key=True, index=True)
    uid = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    recipient = Column(String(200), nullable=False)
    name = Column(String(200), nullable=False)
    location = Column(String(300), nullable=True)
    link = Column(String, nullable=True)
    image_webp_base64 = Column(Text, nullable=True)
    description = Column(Text, nullable=True)
    price = Column(Integer, nullable=True)

    user = relationship("User", foreign_keys=[uid], back_populates="external_gifts")


# Crea las tablas en la base de datos (en desarrollo)
Base.metadata.create_all(bind=engine)


# -------------------------------------------------------------------
# Modelos Pydantic (requests / responses)
# -------------------------------------------------------------------

class HeartbeatResponse(BaseModel):
    alive: bool = True


class UserCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    budget: Optional[int] = Field(
        0,
        ge=0,
        description="Presupuesto del usuario en CLP (por defecto 0)",
    )


class UserOut(BaseModel):
    id: int
    name: str
    budget: int = 0

    class Config:
        from_attributes = True


class UserBudgetPatch(BaseModel):
    """
    Body para PATCH /users/{uid}/budget

    Se valida manualmente que budget >= 0 para poder devolver
    el error con estructura:
      {
        "success": false,
        "error": "INVALID_BUDGET",
        "details": "Budget must be >= 0."
      }
    en vez de un 422 de validación automática.
    """
    budget: int


class GiftCreate(BaseModel):
    uid: int = Field(..., description="ID del usuario que pide el regalo")
    name: str = Field(..., min_length=1, max_length=200)
    location: Optional[str] = Field(None, max_length=300)
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = Field(
        None,
        description="Imagen en formato 'data:image/webp;base64,AAAA...'",
    )
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)


class GiftUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    location: Optional[str] = Field(None, max_length=300)
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = None
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)


class GiftOut(BaseModel):
    id: int
    uid: int
    name: str
    location: Optional[str]
    link: Optional[HttpUrl]
    description: Optional[str]
    price: Optional[int]
    taken_by_uid: Optional[int] = Field(
        None,
        description="UID de quien va a regalar este gift, si aplica",
    )

    class Config:
        from_attributes = True


class GiftImageResponse(BaseModel):
    id: int
    image_webp_base64: str


class ExternalGiftCreate(BaseModel):
    uid: int = Field(..., description="ID del usuario que hará el regalo")
    recipient: str = Field(..., min_length=1, max_length=200)
    name: str = Field(..., min_length=1, max_length=200)
    location: Optional[str] = Field(None, max_length=300)
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = Field(
        None,
        description="Imagen en formato 'data:image/webp;base64,AAAA...'",
    )
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)


class ExternalGiftUpdate(BaseModel):
    recipient: Optional[str] = Field(None, min_length=1, max_length=200)
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    location: Optional[str] = Field(None, max_length=300)
    link: Optional[HttpUrl] = None
    image_webp_base64: Optional[str] = None
    description: Optional[str] = None
    price: Optional[int] = Field(None, ge=0)


class ExternalGiftOut(BaseModel):
    id: int
    uid: int
    recipient: str
    name: str
    location: Optional[str]
    link: Optional[HttpUrl]
    image_webp_base64: Optional[str]
    description: Optional[str]
    price: Optional[int]

    class Config:
        from_attributes = True


# -------------------------------------------------------------------
# Dependencia de base de datos
# -------------------------------------------------------------------

def get_db() -> Session:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


# -------------------------------------------------------------------
# Helpers
# -------------------------------------------------------------------

# Rango de IDs públicos de usuarios
USER_UID_MIN = 1532
USER_UID_MAX = 159_622


def generate_unique_user_id(db: Session) -> int:
    """
    Genera un UID entre USER_UID_MIN y USER_UID_MAX que no exista en la tabla users.
    """
    max_attempts = 10000
    for _ in range(max_attempts):
        candidate = random.randint(USER_UID_MIN, USER_UID_MAX)
        exists = db.query(User).filter(User.id == candidate).first()
        if not exists:
            return candidate
    raise RuntimeError("No se pudo generar un UID único para usuario.")


def error_response(
        status_code: int,
        error: str,
        details: Optional[str] = None,
) -> JSONResponse:
    payload = {"success": False, "error": error}
    if details:
        payload["details"] = details
    return JSONResponse(status_code=status_code, content=payload)


def get_user_or_404(db: Session, uid: int) -> User:
    user = db.query(User).filter(User.id == uid).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found",
        )
    return user


def get_gift_or_404(db: Session, gift_id: int) -> Gift:
    gift = db.query(Gift).filter(Gift.id == gift_id).first()
    if not gift:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Gift not found",
        )
    return gift


def get_external_gift_or_404(db: Session, external_gift_id: int) -> ExternalGift:
    gift = db.query(ExternalGift).filter(ExternalGift.id == external_gift_id).first()
    if not gift:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="External gift not found",
        )
    return gift


# -------------------------------------------------------------------
# Endpoints
# -------------------------------------------------------------------

# Heartbeat ----------------------------------------------------------


@app.get(f"{API_PREFIX}/heartbeat", response_model=HeartbeatResponse)
def heartbeat():
    """
    Verifica que la API está viva.
    Respuesta: {"alive": true}
    """
    return HeartbeatResponse(alive=True)


# Users --------------------------------------------------------------


@app.get(f"{API_PREFIX}/users", response_model=List[UserOut])
def list_users(db: Session = Depends(get_db)):
    """
    Lista todos los usuarios registrados.
    """
    users_db = db.query(User).order_by(User.id.asc()).all()
    return [UserOut(id=u.id, name=u.name, budget=u.budget) for u in users_db]


@app.post(f"{API_PREFIX}/users/new")
def create_user(payload: UserCreate, db: Session = Depends(get_db)):
    """
    Crea un nuevo usuario.

    Request:
    {
      "name": "Luis Godoy",
      "budget": 50000   # opcional
    }

    Responses:
    - 201: {"success": true, "id": UID, "name": "...", "budget": 0}
    - 400: {"success": false, "error": "MISSING_INFORMATION", ...}
    - 409: {"success": false, "error": "USER_ALREADY_EXISTS", ...}
    """
    name = payload.name.strip()
    if not name:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_INFORMATION",
            "Field 'name' must not be empty.",
        )

    # Verificar si ya existe un usuario con ese nombre
    existing = db.query(User).filter(User.name == name).first()
    if existing:
        return error_response(
            status.HTTP_409_CONFLICT,
            "USER_ALREADY_EXISTS",
            "A user with that name already exists.",
        )

    uid = generate_unique_user_id(db)
    budget = payload.budget if payload.budget is not None else 0

    user = User(id=uid, name=name, budget=budget)
    db.add(user)
    db.commit()
    db.refresh(user)

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={
            "success": True,
            "id": user.id,
            "name": user.name,
            "budget": user.budget,
        },
    )


@app.patch(f"{API_PREFIX}/users/{{uid}}/budget")
def patch_user_budget(uid: int, payload: UserBudgetPatch, db: Session = Depends(get_db)):
    """
    Actualiza el presupuesto de un usuario.
    """
    # Validar presupuesto manualmente para controlar el formato de error
    if payload.budget < 0:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "INVALID_BUDGET",
            "Budget must be >= 0.",
        )

    user = db.query(User).filter(User.id == uid).first()
    if user is None:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "USER_NOT_FOUND",
            "User with given uid does not exist.",
        )

    user.budget = payload.budget
    db.commit()
    db.refresh(user)

    return {
        "success": True,
        "id": user.id,
        "name": user.name,
        "budget": user.budget,
    }


# Gifts (regalos pedidos por usuarios) -------------------------------


@app.post(f"{API_PREFIX}/gifts/new")
def create_gift(payload: GiftCreate, db: Session = Depends(get_db)):
    """
    Crea un nuevo gift (regalo solicitado por un usuario).

    Campos obligatorios: uid, name
    """
    # Validar usuario
    try:
        get_user_or_404(db, payload.uid)
    except HTTPException:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "INVALID_UID",
            "User with given uid does not exist.",
        )

    name = payload.name.strip()
    if not name:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_INFORMATION",
            "Field 'name' must not be empty.",
        )

    gift = Gift(
        uid=payload.uid,
        name=name,
        location=payload.location,
        link=str(payload.link) if payload.link is not None else None,
        image_webp_base64=payload.image_webp_base64,
        description=payload.description,
        price=payload.price,
        taken_by_uid=None,
    )
    db.add(gift)
    db.commit()
    db.refresh(gift)

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={
            "success": True,
            "id": gift.id,
            "name": gift.name,
        },
    )


@app.get(f"{API_PREFIX}/gifts", response_model=List[GiftOut])
def list_gifts(db: Session = Depends(get_db)):
    """
    Lista todos los gifts (sin incluir la imagen).
    """
    gifts = db.query(Gift).order_by(Gift.id.asc()).all()
    # Pydantic GiftOut con from_attributes=True mapeará desde el ORM
    return [
        GiftOut(
            id=g.id,
            uid=g.uid,
            name=g.name,
            location=g.location,
            link=g.link,
            description=g.description,
            price=g.price,
            taken_by_uid=g.taken_by_uid,
        )
        for g in gifts
    ]


@app.get(f"{API_PREFIX}/gifts/{{gift_id}}/image", response_model=GiftImageResponse)
def get_gift_image(gift_id: int, db: Session = Depends(get_db)):
    """
    Devuelve la imagen (webp en base64) de un gift específico.
    """
    gift = get_gift_or_404(db, gift_id)
    if not gift.image_webp_base64:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Image not found for this gift",
        )
    return GiftImageResponse(id=gift.id, image_webp_base64=gift.image_webp_base64)


@app.patch(f"{API_PREFIX}/gifts/{{gift_id}}", response_model=GiftOut)
def update_gift(gift_id: int, payload: GiftUpdate, db: Session = Depends(get_db)):
    """
    Edita parámetros de un gift.
    No permite cambiar uid ni taken_by_uid.
    """
    gift = get_gift_or_404(db, gift_id)

    update_data = payload.dict(exclude_unset=True)
    if "name" in update_data:
        new_name = (update_data["name"] or "").strip()
        if not new_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Field 'name' must not be empty.",
            )
        gift.name = new_name
    if "location" in update_data:
        gift.location = update_data["location"]
    if "link" in update_data:
        link_val = update_data["link"]
        gift.link = str(link_val) if link_val is not None else None
    if "image_webp_base64" in update_data:
        gift.image_webp_base64 = update_data["image_webp_base64"]
    if "description" in update_data:
        gift.description = update_data["description"]
    if "price" in update_data:
        gift.price = update_data["price"]

    db.add(gift)
    db.commit()
    db.refresh(gift)

    return GiftOut(
        id=gift.id,
        uid=gift.uid,
        name=gift.name,
        location=gift.location,
        link=gift.link,
        description=gift.description,
        price=gift.price,
        taken_by_uid=gift.taken_by_uid,
    )


@app.delete(f"{API_PREFIX}/gifts/{{gift_id}}")
def delete_gift(gift_id: int, db: Session = Depends(get_db)):
    """
    Borra un gift, sólo si nadie lo ha tomado.
    """
    gift = get_gift_or_404(db, gift_id)

    if gift.taken_by_uid is not None:
        return error_response(
            status.HTTP_409_CONFLICT,
            "GIFT_ALREADY_TAKEN",
            "Gift cannot be deleted because it is already taken.",
        )

    db.delete(gift)
    db.commit()
    return {"success": True}


# Asignar / liberar quién regala un gift -----------------------------


@app.get(f"{API_PREFIX}/gift/gift")
def take_gift(
        gift_id: int = Query(..., description="ID del regalo"),
        giver_uid: int = Query(..., description="UID de quien va a regalar"),
        db: Session = Depends(get_db),
):
    """
    Asigna que 'giver_uid' va a regalar el gift 'gift_id'.
    """
    gift = get_gift_or_404(db, gift_id)

    # Validar usuario que regala
    try:
        get_user_or_404(db, giver_uid)
    except HTTPException:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "INVALID_GIVER_UID",
            "User (giver_uid) does not exist.",
        )

    if gift.taken_by_uid is not None:
        return error_response(
            status.HTTP_409_CONFLICT,
            "GIFT_ALREADY_TAKEN",
            "Gift is already taken by another user.",
        )

    # Evitar que alguien se regale a sí mismo
    if giver_uid == gift.uid:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "INVALID_OPERATION",
            "User cannot take their own gift.",
        )

    gift.taken_by_uid = giver_uid
    db.add(gift)
    db.commit()
    db.refresh(gift)

    return {
        "success": True,
        "gift_id": gift.id,
        "giver_uid": giver_uid,
    }


@app.delete(f"{API_PREFIX}/gift/gift/{{gift_id}}")
def release_gift(gift_id: int, db: Session = Depends(get_db)):
    """
    Libera un gift: deja de estar tomado (no lo borra).
    """
    gift = get_gift_or_404(db, gift_id)

    if gift.taken_by_uid is None:
        return error_response(
            status.HTTP_409_CONFLICT,
            "GIFT_NOT_TAKEN",
            "Gift is not currently taken.",
        )

    gift.taken_by_uid = None
    db.add(gift)
    db.commit()
    db.refresh(gift)

    return {"success": True}


# External gifts -----------------------------------------------------


@app.post(f"{API_PREFIX}/external/new")
def create_external_gift(payload: ExternalGiftCreate, db: Session = Depends(get_db)):
    """
    Crea un regalo externo (no asociado a un usuario receptor interno).
    Campos obligatorios: uid, recipient, name
    """
    # Validar usuario que hará el regalo
    try:
        get_user_or_404(db, payload.uid)
    except HTTPException:
        return error_response(
            status.HTTP_404_NOT_FOUND,
            "INVALID_UID",
            "User with given uid does not exist.",
        )

    recipient = payload.recipient.strip()
    if not recipient:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_INFORMATION",
            "Field 'recipient' must not be empty.",
        )

    name = payload.name.strip()
    if not name:
        return error_response(
            status.HTTP_400_BAD_REQUEST,
            "MISSING_INFORMATION",
            "Field 'name' must not be empty.",
        )

    gift = ExternalGift(
        uid=payload.uid,
        recipient=recipient,
        name=name,
        location=payload.location,
        link=str(payload.link) if payload.link is not None else None,
        image_webp_base64=payload.image_webp_base64,
        description=payload.description,
        price=payload.price,
    )
    db.add(gift)
    db.commit()
    db.refresh(gift)

    return JSONResponse(
        status_code=status.HTTP_201_CREATED,
        content={
            "success": True,
            "external_gift_id": gift.id,
            "name": gift.name,
        },
    )


@app.get(f"{API_PREFIX}/external", response_model=List[ExternalGiftOut])
def list_external_gifts(db: Session = Depends(get_db)):
    """
    Lista todos los regalos externos.
    (Incluye la imagen en base64 si está almacenada.)
    """
    gifts = db.query(ExternalGift).order_by(ExternalGift.id.asc()).all()
    return [
        ExternalGiftOut(
            id=g.id,
            uid=g.uid,
            recipient=g.recipient,
            name=g.name,
            location=g.location,
            link=g.link,
            image_webp_base64=g.image_webp_base64,
            description=g.description,
            price=g.price,
        )
        for g in gifts
    ]


@app.delete(f"{API_PREFIX}/external/{{external_gift_id}}")
def delete_external_gift(external_gift_id: int, db: Session = Depends(get_db)):
    """
    Borra un regalo externo.
    """
    gift = get_external_gift_or_404(db, external_gift_id)
    db.delete(gift)
    db.commit()
    return {"success": True}


@app.patch(
    f"{API_PREFIX}/external/{{external_gift_id}}",
    response_model=ExternalGiftOut,
)
def update_external_gift(
        external_gift_id: int,
        payload: ExternalGiftUpdate,
        db: Session = Depends(get_db),
):
    """
    Edita parámetros de un regalo externo.
    """
    gift = get_external_gift_or_404(db, external_gift_id)

    data = payload.dict(exclude_unset=True)

    if "recipient" in data:
        new_recipient = (data["recipient"] or "").strip()
        if not new_recipient:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Field 'recipient' must not be empty.",
            )
        gift.recipient = new_recipient

    if "name" in data:
        new_name = (data["name"] or "").strip()
        if not new_name:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Field 'name' must not be empty.",
            )
        gift.name = new_name

    if "location" in data:
        gift.location = data["location"]
    if "link" in data:
        link_val = data["link"]
        gift.link = str(link_val) if link_val is not None else None
    if "image_webp_base64" in data:
        gift.image_webp_base64 = data["image_webp_base64"]
    if "description" in data:
        gift.description = data["description"]
    if "price" in data:
        gift.price = data["price"]

    db.add(gift)
    db.commit()
    db.refresh(gift)

    return ExternalGiftOut(
        id=gift.id,
        uid=gift.uid,
        recipient=gift.recipient,
        name=gift.name,
        location=gift.location,
        link=gift.link,
        image_webp_base64=gift.image_webp_base64,
        description=gift.description,
        price=gift.price,
    )


# -------------------------------------------------------------------
# Nota: para ejecutar localmente:
# uvicorn main:app --reload --host 0.0.0.0 --port 8000
# y acceder a /docs o /redoc para ver la documentación.
# -------------------------------------------------------------------
