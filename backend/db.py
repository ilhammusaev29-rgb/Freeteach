"""SQLite через SQLAlchemy — первое персистентное хранилище в проекте
(аккаунты и заметки; прогресс по урокам по-прежнему живёт в localStorage браузера)."""
from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

import config

config.DATA_DIR.mkdir(parents=True, exist_ok=True)

engine = create_engine(
    config.DATABASE_URL,
    connect_args={"check_same_thread": False} if config.DATABASE_URL.startswith("sqlite") else {},
    # облачный Postgres (Neon и т.п.) закрывает простаивающие соединения — проверяем перед выдачей
    pool_pre_ping=True,
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)


class Base(DeclarativeBase):
    pass


def get_db():
    db: Session = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db() -> None:
    import models  # noqa: F401 — регистрирует модели в Base.metadata перед create_all

    Base.metadata.create_all(bind=engine)
    _migrate_sqlite()


def _migrate_sqlite() -> None:
    """create_all не меняет уже существующие таблицы — здесь добираем недостающие
    колонки у ранее созданных таблиц (SQLite умеет только ADD COLUMN, этого достаточно
    для аддитивных изменений вроде полей подтверждения почты)."""
    if not config.DATABASE_URL.startswith("sqlite"):
        return
    with engine.begin() as conn:
        for table in Base.metadata.tables.values():
            existing = {row[1] for row in conn.exec_driver_sql(f'PRAGMA table_info("{table.name}")')}
            if not existing:
                continue  # таблицы ещё нет — её создал create_all с полной схемой
            for column in table.columns:
                if column.name in existing:
                    continue
                col_type = column.type.compile(engine.dialect)
                conn.exec_driver_sql(f'ALTER TABLE "{table.name}" ADD COLUMN "{column.name}" {col_type}')
                # ALTER TABLE ADD COLUMN в SQLite всегда делает колонку nullable — для старых
                # строк заполняем её Python-дефолтом модели, если он задан и не пустой
                default = getattr(column.default, "arg", None)
                if default is not None and not callable(default):
                    conn.exec_driver_sql(
                        f'UPDATE "{table.name}" SET "{column.name}" = :v WHERE "{column.name}" IS NULL',
                        {"v": default},
                    )
