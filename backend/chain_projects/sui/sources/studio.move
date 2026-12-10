module studio::check_in;

use sui::table::{Self, Table};

const EAlreadyCheckedIn: u64 = 0;

public struct Attendance has key {
    id: UID,
    guests: Table<address, bool>,
}

fun init(ctx: &mut TxContext) {
    transfer::share_object(new(ctx));
}

fun new(ctx: &mut TxContext): Attendance {
    Attendance { id: object::new(ctx), guests: table::new(ctx) }
}

public fun check_in(attendance: &mut Attendance, ctx: &TxContext) {
    let guest = tx_context::sender(ctx);
    assert!(!attendance.guests.contains(guest), EAlreadyCheckedIn);
    attendance.guests.add(guest, true);
}

public fun count(attendance: &Attendance): u64 { attendance.guests.length() }

#[test_only]
public(package) fun create_for_test(ctx: &mut TxContext): Attendance { new(ctx) }

#[test_only]
public(package) fun share_for_test(attendance: Attendance) { transfer::share_object(attendance); }
