
# # from sqlalchemy import Column, Integer, String, Boolean, DateTime, text
# # from app.core.database import Base


# # class Unit(Base):
# #     __tablename__ = "units"

# #     id = Column(Integer, primary_key=True, index=True)

# #     unit_name = Column(String(50), nullable=False, unique=True)

# #     is_active = Column(
# #         Boolean,
# #         nullable=False,
# #         server_default=text("1")
# #     )

# #     created_at = Column(
# #         DateTime,
# #         nullable=False,
# #         server_default=text("SYSDATETIME()")
# #     )

# #     updated_at = Column(
# #         DateTime,
# #         nullable=False,
# #         server_default=text("SYSDATETIME()")
# #     )







# from sqlalchemy import Column, Integer, String, DateTime, text

# from app.core.database import Base


# class Company(Base):
#     __tablename__ = "companies"

#     id = Column(Integer, primary_key=True, index=True)

#     company_name = Column(String(200), nullable=False)

#     nexus_id = Column(String(150), nullable=True, unique=True)

#     created_at = Column(
#         DateTime,
#         nullable=False,
#         server_default=text("SYSDATETIME()")
#     )




from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    ForeignKey,
    text,
)

from app.core.database import Base


class Unit(Base):
    __tablename__ = "units"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
    )

    company_id = Column(
        Integer,
        ForeignKey("companies.id"),
        nullable=False,
        index=True,
    )

    unit_name = Column(
        String(50),
        nullable=False,
    )

    is_active = Column(
        Boolean,
        nullable=False,
        server_default=text("1"),
    )

    created_at = Column(
        DateTime,
        nullable=False,
        server_default=text("SYSDATETIME()"),
    )

    updated_at = Column(
        DateTime,
        nullable=False,
        server_default=text("SYSDATETIME()"),
    )
