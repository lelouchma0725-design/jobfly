"""0020: user_settings 加 size_penalties（公司規模扣分偏好，用戶可調）

Revision ID: 0020
Revises: 0019
"""
from alembic import op

revision = "0020"
down_revision = "0019"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        "ALTER TABLE user_settings ADD COLUMN IF NOT EXISTS size_penalties jsonb "
        "NOT NULL DEFAULT '{\"small\": -20, \"medium\": -10, \"large\": 0, \"unknown\": -10}'::jsonb"
    )


def downgrade() -> None:
    op.execute("ALTER TABLE user_settings DROP COLUMN IF EXISTS size_penalties")
