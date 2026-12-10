window.WORKSHOP_SCHEMA = {
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "ModelSelection",
  "$defs": {
    "request": {
      "title": "ModelSelectionRequest",
      "type": "object",
      "additionalProperties": false,
      "required": [
        "id",
        "work_kind",
        "writes_code",
        "verifier",
        "spec_precision",
        "novelty",
        "risk_domains",
        "independent_seams",
        "est_context_tokens",
        "depth",
        "attempt"
      ],
      "properties": {
        "id": {
          "type": "string",
          "description": "Block id from the plan."
        },
        "work_kind": {
          "description": "plan requires writes_code=false and no user_override.pattern=decompose (rejected, exit 2).",
          "enum": [
            "coordinate",
            "plan",
            "review",
            "security_review",
            "explore",
            "mechanical_edit",
            "docs",
            "implement",
            "test",
            "debug"
          ]
        },
        "writes_code": {
          "type": "boolean"
        },
        "needs_code_understanding": {
          "type": "boolean",
          "default": true
        },
        "verifier": {
          "enum": [
            "none",
            "human_read",
            "lint_build",
            "unit_tests",
            "failing_test_repro",
            "integration_tests"
          ]
        },
        "spec_precision": {
          "enum": [
            "exact",
            "clear",
            "partial",
            "ambiguous"
          ]
        },
        "novelty": {
          "enum": [
            "pattern_exists",
            "adapt_pattern",
            "novel"
          ]
        },
        "risk_domains": {
          "type": "array",
          "uniqueItems": true,
          "items": {
            "enum": [
              "security",
              "auth",
              "crypto",
              "secrets",
              "data_migration",
              "public_api",
              "concurrency",
              "infra_deploy",
              "billing"
            ]
          }
        },
        "independent_seams": {
          "type": "integer",
          "minimum": 1
        },
        "est_context_tokens": {
          "type": "integer",
          "minimum": 0
        },
        "depth": {
          "type": "integer",
          "minimum": 0,
          "maximum": 1
        },
        "attempt": {
          "type": "integer",
          "minimum": 0
        },
        "local_only": {
          "type": "boolean",
          "default": true,
          "description": "Conservative default true: the block needs local-only resources and runs locally. Set false to allow cloud execution."
        },
        "integration_branch": {
          "type": "string",
          "description": "Branch that child-session PRs target; optional."
        },
        "title": {
          "type": "string",
          "description": "Plan-only: block title shown by --plan."
        },
        "depends_on": {
          "type": "array",
          "items": {
            "type": "string"
          },
          "description": "Plan-only: ids of blocks that must finish first."
        },
        "parent": {
          "type": "string",
          "description": "Plan-only: id of the decompose block this block is a child of."
        },
        "branch": {
          "type": "string",
          "description": "Plan-only: working branch shown in a sub-coordinator section."
        },
        "prior_failure": {
          "enum": [
            "none",
            "validation_failed",
            "worker_escalated_ambiguity",
            "loop_cap_hit",
            "review_rejected"
          ],
          "default": "none"
        },
        "user_override": {
          "type": "object",
          "additionalProperties": false,
          "properties": {
            "pattern": {
              "enum": [
                "single",
                "decompose"
              ]
            },
            "profile": {
              "enum": [
                "P0",
                "P1",
                "P2L",
                "P2",
                "P3",
                "P3b",
                "P4M",
                "P4"
              ]
            },
            "effort": {
              "enum": [
                "low",
                "medium",
                "high",
                "xhigh",
                "max"
              ]
            }
          }
        }
      }
    },
    "response": {
      "title": "ModelSelectionResponse",
      "type": "object",
      "required": [
        "id",
        "pattern",
        "profile",
        "model_family",
        "model_id",
        "effort",
        "loop_cap",
        "requires_independent_review",
        "next_on_failure",
        "unit",
        "pr_target",
        "execution_location",
        "rule",
        "rationale"
      ],
      "additionalProperties": false,
      "properties": {
        "id": {
          "type": "string"
        },
        "pattern": {
          "enum": [
            "single",
            "decompose",
            "review_loop",
            "refine_spec",
            "human"
          ]
        },
        "profile": {
          "enum": [
            "P0",
            "P1",
            "P2L",
            "P2",
            "P3",
            "P3b",
            "P4M",
            "P4",
            null
          ]
        },
        "model_family": {
          "enum": [
            "fast",
            "efficient",
            "balanced",
            "reasoning",
            null
          ]
        },
        "model_id": {
          "type": "null"
        },
        "effort": {
          "enum": [
            "low",
            "medium",
            "high",
            "xhigh",
            "max",
            null
          ]
        },
        "loop_cap": {
          "type": "integer",
          "minimum": 0
        },
        "requires_independent_review": {
          "type": "boolean"
        },
        "next_on_failure": {
          "enum": [
            "P0",
            "P1",
            "P2L",
            "P2",
            "P3",
            "P3b",
            "P4M",
            "P4",
            "review_loop",
            "human",
            null
          ]
        },
        "unit": {
          "enum": [
            "child_session",
            "task_agent",
            null
          ]
        },
        "pr_target": {
          "type": [
            "string",
            "null"
          ]
        },
        "execution_location": {
          "enum": [
            "local",
            "cloud",
            null
          ]
        },
        "coordinator": {
          "type": "object"
        },
        "steps": {
          "type": "array"
        },
        "max_cycles": {
          "type": "integer",
          "minimum": 0
        },
        "closing_review": {
          "type": "boolean"
        },
        "on_exhausted": {
          "enum": [
            "human"
          ]
        },
        "review_policy": {
          "type": "object"
        },
        "rule": {
          "type": "string"
        },
        "rationale": {
          "type": "string"
        }
      }
    }
  }
};
