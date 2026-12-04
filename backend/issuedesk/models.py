from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

Status = Literal["inbox", "backlog", "planned", "in_progress", "verification", "done", "cancelled"]
Kind = Literal["bug", "feature", "improvement", "maintenance"]
Priority = Literal["urgent", "high", "medium", "low", "none"]
Severity = Literal["critical", "major", "minor", "cosmetic", "none"]


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class Credentials(StrictModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=False)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=12, max_length=256)

    @field_validator("email")
    @classmethod
    def email_address(cls, value):
        value = value.strip()
        if "@" not in value or "." not in value.rsplit("@", 1)[1]:
            raise ValueError("Enter a valid email address")
        return value.lower()


class Setup(Credentials):
    name: str = Field(min_length=1, max_length=80)
    workspace: str = Field(default="My workspace", min_length=1, max_length=80)
    seed_backlog: bool = True

    @field_validator("name", "workspace", mode="before")
    @classmethod
    def strip_display_names(cls, value):
        return value.strip() if isinstance(value, str) else value


class ProjectInput(StrictModel):
    name: str = Field(min_length=1, max_length=100)
    prefix: str = Field(pattern=r"^[A-Z][A-Z0-9]{1,7}$")
    description: str = Field(default="", max_length=4000)
    color: str = Field(default="#5271ff", pattern=r"^#[0-9a-fA-F]{6}$")


class ProjectUpdate(StrictModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=4000)
    color: str | None = Field(default=None, pattern=r"^#[0-9a-fA-F]{6}$")
    archived: bool = False


class MilestoneInput(StrictModel):
    name: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=4000)
    due_date: date | None = None


class IssueInput(StrictModel):
    project_id: str
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(default="", max_length=30000)
    type: Kind = "bug"
    status: Status = "inbox"
    priority: Priority = "medium"
    severity: Severity = "none"
    labels: list[str] = Field(default_factory=list, max_length=20)
    steps: str = Field(default="", max_length=20000)
    expected: str = Field(default="", max_length=10000)
    actual: str = Field(default="", max_length=10000)
    environment: str = Field(default="", max_length=2000)
    verification: str = Field(default="", max_length=10000)
    milestone_id: str | None = None

    @field_validator("labels")
    @classmethod
    def valid_labels(cls, labels):
        if any(not x.strip() or len(x) > 40 for x in labels):
            raise ValueError("Labels must contain 1–40 characters")
        return list(dict.fromkeys(x.strip() for x in labels))


class IssueUpdate(IssueInput):
    version: int = Field(ge=1)


class CommentInput(StrictModel):
    body: str = Field(min_length=1, max_length=10000)
