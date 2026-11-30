
# # from sqlalchemy import (
# #     Column,
# #     Integer,
# #     String,
# #     Boolean,
# #     DateTime,
# #     ForeignKey,
# #     text
# # )

# # from app.core.database import Base


# # class Product(Base):
# #     __tablename__ = "products"

# #     id = Column(Integer, primary_key=True, index=True)

# #     product_name = Column(String(200), nullable=False, unique=True)

# #     unit_id = Column(
# #         Integer,
# #         ForeignKey("units.id"),
# #         nullable=False
# #     )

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







# from sqlalchemy import (
#     Column,
#     Integer,
#     String,
#     Boolean,
#     DateTime,
#     ForeignKey,
#     Table,
#     text
# )
# from sqlalchemy.orm import relationship

# from app.core.database import Base


# # Junction table: one product can have multiple units
# product_units = Table(
#     "product_units",
#     Base.metadata,
#     Column(
#         "product_id",
#         Integer,
#         ForeignKey("products.id", ondelete="CASCADE"),
#         primary_key=True
#     ),
#     Column(
#         "unit_id",
#         Integer,
#         ForeignKey("units.id", ondelete="CASCADE"),
#         primary_key=True
#     )
# )


# class Product(Base):
#     __tablename__ = "products"

#     id = Column(Integer, primary_key=True, index=True)

#     # Duplicate product names are now allowed.
#     product_name = Column(
#         String(200),
#         nullable=False,
#         index=True
#     )

#     # Retained as the primary/default unit for compatibility.
#     unit_id = Column(
#         Integer,
#         ForeignKey("units.id"),
#         nullable=False
#     )

#     # All units available for this product.
#     units = relationship(
#         "Unit",
#         secondary=product_units,
#         lazy="select"
#     )

#     @property
#     def unit_ids(self):
#         return [unit.id for unit in self.units]

#     is_active = Column(
#         Boolean,
#         nullable=False,
#         server_default=text("1")
#     )

#     created_at = Column(
#         DateTime,
#         nullable=False,
#         server_default=text("SYSDATETIME()")
#     )

#     updated_at = Column(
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
    ForeignKeyConstraint,
    and_,
    text,
)
from sqlalchemy.orm import relationship, foreign

from app.core.database import Base
from app.models.units import Unit

class ProductUnit(Base):
    __tablename__ = "product_units"

    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "product_id"],
            ["products.company_id", "products.id"],
            name="FK_product_units_products_company",
        ),
        ForeignKeyConstraint(
            ["company_id", "unit_id"],
            ["units.company_id", "units.id"],
            name="FK_product_units_units_company",
        ),
    )

    product_id = Column(Integer, primary_key=True, nullable=False)
    unit_id = Column(Integer, primary_key=True, nullable=False)

    company_id = Column(
        Integer,
        ForeignKey("companies.id"),
        nullable=False,
    )

    product = relationship(
        "Product",
        back_populates="_unit_links",
        primaryjoin=lambda: and_(
            Product.id == foreign(ProductUnit.product_id),
            Product.company_id == ProductUnit.company_id,
        ),
        foreign_keys=lambda: [ProductUnit.product_id],
    )

    unit = relationship(
        "Unit",
        primaryjoin=lambda: and_(
            Unit.id == foreign(ProductUnit.unit_id),
            Unit.company_id == ProductUnit.company_id,
        ),
        foreign_keys=lambda: [ProductUnit.unit_id],
    )


class Product(Base):
    __tablename__ = "products"

    __table_args__ = (
        ForeignKeyConstraint(
            ["company_id", "unit_id"],
            ["units.company_id", "units.id"],
            name="FK_products_units_company",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)

    company_id = Column(
        Integer,
        ForeignKey("companies.id"),
        nullable=False,
        index=True,
    )

    product_name = Column(
        String(200),
        nullable=False,
        index=True,
    )

    unit_id = Column(Integer, nullable=False)

    _unit_links = relationship(
        "ProductUnit",
        back_populates="product",
        primaryjoin=lambda: and_(
            Product.id == foreign(ProductUnit.product_id),
            Product.company_id == ProductUnit.company_id,
        ),
        foreign_keys=lambda: [ProductUnit.product_id],
        cascade="all, delete-orphan",
        lazy="select",
    )

    @property
    def units(self):
        return [
            link.unit
            for link in self._unit_links
            if link.unit is not None
        ]

    @units.setter
    def units(self, selected_units):
        self._unit_links = [
            ProductUnit(
                unit=unit,
                unit_id=unit.id,
                company_id=self.company_id,
            )
            for unit in selected_units
        ]

    @property
    def unit_ids(self):
        return [unit.id for unit in self.units]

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
