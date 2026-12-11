"""Maintainers' check: exactly the seeded tests fail and every practice module is covered."""
from collections import namedtuple
import io
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest

PRACTICE = Path(__file__).resolve().parent.parent
TOOLS = PRACTICE / "tools"
MIN_COVERAGE = 85
TEST_PATTERN = "test_*.py"
SEEDED_FAILURES = frozenset({
    "easy.test_shipping.ShippingTests.test_order_reaching_the_threshold_ships_free",
    "hard.test_checkout.CheckoutTests."
    "test_guest_pays_list_price_after_a_member_bought_the_same_item",
    "story.test_till.TillTests.test_total_for_a_single_gift_wrap",
    *(
        f"story.test_coupons.CouponTests.{name}"
        for name in (
            "test_welcome_coupon_takes_ten_percent_off_before_tax",
            "test_staff_coupon_takes_a_quarter_off_before_tax",
            "test_receipt_shows_the_coupon_only_when_one_is_used",
            "test_an_unknown_code_is_rejected",
        )
    ),
})
# A row of `python3 -m trace --summary`: line count, percentage, module name, (path).
SUMMARY_ROW = re.compile(r"^\s*\d+\s+(\d+)(?:\.\d+)?%\s+\S+\s+\((.+)\)\s*$", re.MULTILINE)

Suite = namedtuple("Suite", "start top")
Outcome = namedtuple("Outcome", "failed skipped")


def run_suite(suite):
    """Run a suite quietly and return the ids of its failed and skipped tests."""
    tests = unittest.TestLoader().discover(str(suite.start), TEST_PATTERN, str(suite.top))
    result = unittest.TextTestRunner(stream=io.StringIO()).run(tests)
    broken = [test for test, _ in result.failures + result.errors] + result.unexpectedSuccesses
    return Outcome(
        {test.id() for test in broken},
        {test.id() for test, _ in result.skipped},
    )


def outcome_problems(failed, skipped, expected):
    """Describe every difference between the actual and the expected failures."""
    return (
        [f"unexpected failure: {name}" for name in sorted(failed - expected)]
        + [f"seeded test did not fail: {name}" for name in sorted(expected - failed)]
        + [f"skipped test: {name}" for name in sorted(skipped)]
    )


def parse_summary(text):
    """Map each file path in a trace summary to its line coverage percentage."""
    return {str(Path(path).resolve()): int(percent) for percent, path in SUMMARY_ROW.findall(text)}


def trace_suite(suite):
    """Run a suite under the standard library's ``trace`` and return its coverage."""
    with tempfile.TemporaryDirectory() as coverdir:
        command = [
            sys.executable, "-m", "trace", "--count", "--summary", "--missing",
            "--coverdir", coverdir, "--module", "unittest", "discover",
            "-s", str(suite.start), "-t", str(suite.top), "-p", TEST_PATTERN,
        ]
        done = subprocess.run(command, cwd=suite.top, capture_output=True, text=True, check=False)
    return parse_summary(done.stdout)


def practice_modules(root):
    """Return the modules that need coverage: everything but tests and package markers."""
    return sorted(
        path.resolve()
        for path in root.rglob("*.py")
        if not path.name.startswith(("test_", "__"))
    )


def coverage_problems(modules, coverage):
    """Describe every module below the coverage floor (never imported counts as 0%)."""
    return [
        f"coverage below {MIN_COVERAGE}%: {module} ({coverage.get(str(module), 0)}%)"
        for module in modules
        if coverage.get(str(module), 0) < MIN_COVERAGE
    ]


def verify(root, suites, expected):
    """Return ``(problems, coverage)`` for the practice tree at ``root``."""
    failed, skipped, coverage = set(), set(), {}
    for suite in suites:
        outcome = run_suite(suite)
        failed |= outcome.failed
        skipped |= outcome.skipped
        for path, percent in trace_suite(suite).items():
            coverage[path] = max(percent, coverage.get(path, 0))
    modules = practice_modules(root)
    problems = outcome_problems(failed, skipped, expected) + coverage_problems(modules, coverage)
    return problems, {module: coverage.get(str(module), 0) for module in modules}


def main(root=PRACTICE, suites=None, expected=SEEDED_FAILURES):
    """Print the report and return the exit status."""
    suites = suites or (Suite(PRACTICE, PRACTICE), Suite(TOOLS, TOOLS))
    problems, coverage = verify(root, suites, expected)
    for module, percent in coverage.items():
        print(f"{percent:>3}%  {module.relative_to(root.resolve())}")
    for problem in problems:
        print(problem, file=sys.stderr)
    if problems:
        return 1
    print(f"Exactly the {len(expected)} seeded tests fail; everything else passes.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
