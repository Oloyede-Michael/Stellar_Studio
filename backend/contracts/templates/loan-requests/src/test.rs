extern crate std;

use super::{LoanError, LoanRequests, LoanRequestsClient};
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    Address, Env, IntoVal,
};

fn setup(env: &Env) -> (Address, Address, Address, Address) {
    let owner = Address::generate(env);
    let borrower = Address::generate(env);
    let token = env.register_stellar_asset_contract_v2(owner.clone()).address();
    StellarAssetClient::new(env, &token).mock_all_auths().mint(&owner, &100);
    let contract = env.register(LoanRequests, (&owner, &token));
    (owner, borrower, token, contract)
}

#[test]
fn borrower_authorizes_request_and_amount_must_be_positive() {
    let env = Env::default();
    let (owner, borrower, _, id) = setup(&env);
    let client = LoanRequestsClient::new(&env, &id);
    assert!(client.mock_auths(&[MockAuth {
        address: &owner,
        invoke: &MockAuthInvoke {
            contract: &id, fn_name: "request", args: (&borrower, 25_i128).into_val(&env), sub_invokes: &[],
        },
    }]).try_request(&borrower, &25).is_err());
    assert_eq!(client.mock_all_auths().try_request(&borrower, &0), Err(Ok(LoanError::InvalidAmount)));
    assert_eq!(client.mock_all_auths().request(&borrower, &25), 1);
    let request = client.get_request(&1).unwrap();
    assert_eq!(request.borrower, borrower);
    assert_eq!(request.amount, 25);
    assert!(!request.paid);
}

#[test]
fn only_owner_can_disburse_and_payment_cannot_repeat() {
    let env = Env::default();
    let (owner, borrower, token, id) = setup(&env);
    let client = LoanRequestsClient::new(&env, &id);
    let loan = client.mock_all_auths().request(&borrower, &25);
    assert!(client.mock_auths(&[MockAuth {
        address: &borrower,
        invoke: &MockAuthInvoke {
            contract: &id, fn_name: "disburse", args: (&loan,).into_val(&env), sub_invokes: &[],
        },
    }]).try_disburse(&loan).is_err());
    assert!(!client.get_request(&loan).unwrap().paid);
    assert_eq!(TokenClient::new(&env, &token).balance(&borrower), 0);

    client.mock_auths(&[MockAuth {
        address: &owner,
        invoke: &MockAuthInvoke {
            contract: &id, fn_name: "disburse", args: (&loan,).into_val(&env),
            sub_invokes: &[MockAuthInvoke {
                contract: &token, fn_name: "transfer",
                args: (&owner, &borrower, 25_i128).into_val(&env), sub_invokes: &[],
            }],
        },
    }]).disburse(&loan);

    assert_eq!(TokenClient::new(&env, &token).balance(&borrower), 25);
    assert_eq!(TokenClient::new(&env, &token).balance(&owner), 75);
    assert!(client.get_request(&loan).unwrap().paid);
    assert_eq!(client.mock_all_auths().try_disburse(&loan), Err(Ok(LoanError::AlreadyPaid)));
    assert_eq!(TokenClient::new(&env, &token).balance(&borrower), 25);
}

#[test]
fn a_failed_transfer_leaves_the_request_pending() {
    let env = Env::default();
    let (owner, borrower, token, id) = setup(&env);
    let client = LoanRequestsClient::new(&env, &id);
    let loan = client.mock_all_auths().request(&borrower, &101);
    assert_eq!(client.mock_all_auths().try_disburse(&99), Err(Ok(LoanError::UnknownRequest)));
    assert!(client.mock_all_auths().try_disburse(&loan).is_err());
    assert!(!client.get_request(&loan).unwrap().paid);
    assert_eq!(TokenClient::new(&env, &token).balance(&owner), 100);
    assert_eq!(TokenClient::new(&env, &token).balance(&borrower), 0);
}
