from sqlalchemy import Column, Integer, String, DateTime, text
from app.core.database import Base


class Company(Base):
    __tablename__ = "companies"

    id = Column(Integer, primary_key=True, index=True)

    company_name = Column(String(200), nullable=False)

    nexus_id = Column(String(150), nullable=True, unique=True)

    created_at = Column(
        DateTime,
        nullable=False,
        server_default=text("GETDATE()")
    )