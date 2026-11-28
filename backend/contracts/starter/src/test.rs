extern crate std;

use super::{DigestRegistry, DigestRegistryClient};
use soroban_sdk::{
    testutils::{Address as _, MockAuth, MockAuthInvoke},
    Address, BytesN, Env, IntoVal,
};

#[test]
fn a_new_registry_is_empty() {
    let env = Env::default();
    let owner = Address::generate(&env);
    let id = env.register(DigestRegistry, (&owner,));
    assert_eq!(DigestRegistryClient::new(&env, &id).get_digest(), None);
}

#[test]
fn the_owner_can_store_a_digest() {
    let env = Env::default();
    let owner = Address::generate(&env);
    let id = env.register(DigestRegistry, (&owner,));
    let client = DigestRegistryClient::new(&env, &id);
    let digest = BytesN::from_array(&env, &[42; 32]);

    client
        .mock_auths(&[MockAuth {
            address: &owner,
            invoke: &MockAuthInvoke {
                contract: &id,
                fn_name: "set_digest",
                args: (&digest,).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .set_digest(&digest);

    assert_eq!(client.get_digest(), Some(digest));
}

#[test]
fn a_different_signer_cannot_store_a_digest() {
    let env = Env::default();
    let owner = Address::generate(&env);
    let other = Address::generate(&env);
    let id = env.register(DigestRegistry, (&owner,));
    let client = DigestRegistryClient::new(&env, &id);
    let digest = BytesN::from_array(&env, &[42; 32]);

    let result = client
        .mock_auths(&[MockAuth {
            address: &other,
            invoke: &MockAuthInvoke {
                contract: &id,
                fn_name: "set_digest",
                args: (&digest,).into_val(&env),
                sub_invokes: &[],
            },
        }])
        .try_set_digest(&digest);

    assert!(result.is_err());
    assert_eq!(client.get_digest(), None);
}
