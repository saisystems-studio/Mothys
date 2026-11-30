# from datetime import datetime
# from decimal import Decimal
# from decimal import Decimal
# from pydantic import BaseModel
# from sqlalchemy import (
#     Column,
#     Integer,
#     String,
#     DateTime,
#     Numeric,
#     ForeignKey,
#     CheckConstraint,
#     Index
# )

# from app.core.database import Base


# class StockMovement(Base):
#     __tablename__ = "stock_movements"

#     id = Column(Integer, primary_key=True, index=True, autoincrement=True)

#     product_id = Column(
#         Integer,
#         ForeignKey("products.id"),
#         nullable=False
#     )

#     # Unit this movement was recorded in. Stock is kept per product + unit,
#     # and units are never converted into each other.
#     unit_id = Column(
#         Integer,
#         ForeignKey("units.id"),
#         nullable=False
#     )

#     movement_type = Column(
#         String(20),
#         nullable=False
#     )

#     quantity = Column(
#         Numeric(15, 3),
#         nullable=False
#     )

#     voucher_item_id = Column(
#         Integer,
#         ForeignKey("voucher_items.id"),
#         nullable=True
#     )

#     created_by = Column(
#         Integer,
#         ForeignKey("users.id"),
#         nullable=False
#     )

#     created_at = Column(
#         DateTime,
#         nullable=False,
#         default=datetime.now
#     )

#     __table_args__ = (
#         CheckConstraint(
#             "movement_type IN ('OPENING', 'IN', 'OUT', 'ADJUSTMENT')",
#             name="CK_stock_movements_movement_type"
#         ),
#         CheckConstraint(
#             "quantity <> 0 AND (movement_type = 'ADJUSTMENT' OR quantity > 0)",
#             name="CK_stock_movements_quantity"
#         ),
#         Index(
#             "UX_stock_movements_voucher_item",
#             "voucher_item_id",
#             unique=True,
#             mssql_where=voucher_item_id.isnot(None)
#         ),
#     )
    



from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    DateTime,
    Numeric,
    ForeignKey,
    ForeignKeyConstraint,
    CheckConstraint,
    Index,
)

from app.core.database import Base


class StockMovement(Base):
    __tablename__ = "stock_movements"

    id = Column(
        Integer,
        primary_key=True,
        index=True,
        autoincrement=True,
    )

    company_id = Column(
        Integer,
        ForeignKey("companies.id"),
        nullable=False,
        index=True,
    )

    product_id = Column(
        Integer,
        nullable=False,
    )

    unit_id = Column(
        Integer,
        nullable=False,
    )

    movement_type = Column(
        String(20),
        nullable=False,
    )

    quantity = Column(
        Numeric(15, 3),
        nullable=False,
    )

    voucher_item_id = Column(
        Integer,
        nullable=True,
    )

    created_by = Column(
        Integer,
        nullable=False,
    )

    created_at = Column(
        DateTime,
        nullable=False,
        default=datetime.now,
    )

    __table_args__ = (
        # Product must belong to the same company
        ForeignKeyConstraint(
            ["company_id", "product_id"],
            ["products.company_id", "products.id"],
            name="FK_stock_movements_products_company",
        ),

        # Unit must belong to the same company
        ForeignKeyConstraint(
            ["company_id", "unit_id"],
            ["units.company_id", "units.id"],
            name="FK_stock_movements_units_company",
        ),

        # Voucher item must belong to the same company
        ForeignKeyConstraint(
            ["company_id", "voucher_item_id"],
            ["voucher_items.company_id", "voucher_items.id"],
            name="FK_stock_movements_voucher_items_company",
        ),

        # Creator must belong to the same company
        ForeignKeyConstraint(
            ["company_id", "created_by"],
            ["users.company_id", "users.id"],
            name="FK_stock_movements_users_company",
        ),

        CheckConstraint(
            "movement_type IN ('OPENING', 'IN', 'OUT', 'ADJUSTMENT')",
            name="CK_stock_movements_movement_type",
        ),

        CheckConstraint(
            "quantity <> 0 AND (movement_type = 'ADJUSTMENT' OR quantity > 0)",
            name="CK_stock_movements_quantity",
        ),

        Index(
            "UX_stock_movements_voucher_item",
            "voucher_item_id",
            unique=True,
            mssql_where=voucher_item_id.isnot(None),
        ),
    )
