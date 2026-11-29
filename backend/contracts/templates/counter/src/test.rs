extern crate std;

use super::{AccountCounter, AccountCounterClient};
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    Address, Env, IntoVal,
};

#[test]
fn counts_are_independent_and_start_at_zero() {
    let env = Env::default();
    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let id = env.register(AccountCounter, ());
    let client = AccountCounterClient::new(&env, &id);
    assert_eq!(client.get(&alice), 0);
    let auth = [MockAuth {
        address: &alice,
        invoke: &MockAuthInvoke {
            contract: &id,
            fn_name: "increment",
            args: (&alice,).into_val(&env),
            sub_invokes: &[],
        },
    }];
    assert_eq!(client.mock_auths(&auth).increment(&alice), 1);
    assert_eq!(client.mock_auths(&auth).increment(&alice), 2);
    assert_eq!(client.get(&bob), 0);
}

#[test]
fn another_signer_cannot_increment_the_count() {
    let env = Env::default();
    let alice = Address::generate(&env);
    let bob = Address::generate(&env);
    let id = env.register(AccountCounter, ());
    let client = AccountCounterClient::new(&env, &id);
    assert!(client.mock_auths(&[MockAuth {
        address: &bob,
        invoke: &MockAuthInvoke {
            contract: &id,
            fn_name: "increment",
            args: (&alice,).into_val(&env),
            sub_invokes: &[],
        },
    }]).try_increment(&alice).is_err());
    assert_eq!(client.get(&alice), 0);
}
