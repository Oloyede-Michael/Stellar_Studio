#[test_only]
module studio::check_in_tests;

use studio::check_in::{Self, Attendance};
use sui::test_scenario;

#[test]
fun records_a_guest() {
    let ctx = &mut tx_context::dummy();
    let mut attendance = check_in::create_for_test(ctx);
    check_in::check_in(&mut attendance, ctx);
    assert!(check_in::count(&attendance) == 1);
    check_in::share_for_test(attendance);
}

#[test, expected_failure(abort_code = 0, location = studio::check_in)]
fun rejects_a_duplicate() {
    let mut scenario = test_scenario::begin(@0xA);
    let attendance = check_in::create_for_test(scenario.ctx());
    check_in::share_for_test(attendance);
    scenario.next_tx(@0xA);
    let mut attendance = scenario.take_shared<Attendance>();
    check_in::check_in(&mut attendance, scenario.ctx());
    check_in::check_in(&mut attendance, scenario.ctx());
    test_scenario::return_shared(attendance);
    scenario.end();
}
