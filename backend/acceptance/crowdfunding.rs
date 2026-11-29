use soroban_sdk::{
    testutils::{Address as _, Ledger, MockAuth, MockAuthInvoke},
    token::{StellarAssetClient, TokenClient},
    Address, Env, Error, IntoVal, Symbol, TryFromVal, Val, Vec,
};

const DEADLINE: u64 = 100;

struct Fixture {
    env: Env,
    contract: Address,
    token: Address,
    creator: Address,
    alice: Address,
    bob: Address,
    outsider: Address,
}

impl Fixture {
    fn new() -> Self {
        let wasm = std::fs::read("/tmp/stella-acceptance/candidate.wasm").unwrap();
        let env = Env::default();
        env.ledger().set_timestamp(1);
        let contract = env.register(wasm.as_slice(), ());
        let admin = Address::generate(&env);
        let token = env.register_stellar_asset_contract_v2(admin).address();
        let creator = Address::generate(&env);
        let alice = Address::generate(&env);
        let bob = Address::generate(&env);
        let outsider = Address::generate(&env);
        let issuer = StellarAssetClient::new(&env, &token);
        for investor in [&alice, &bob] {
            issuer.mock_all_auths().mint(investor, &100);
        }
        Self { env, contract, token, creator, alice, bob, outsider }
    }

    fn call<T: TryFromVal<Env, Val>>(
        &self, name: &str, args: Vec<Val>, signer: &Address, sub_invokes: &[MockAuthInvoke],
    ) -> Option<T> {
        self.env.mock_auths(&[MockAuth {
            address: signer,
            invoke: &MockAuthInvoke { contract: &self.contract, fn_name: name, args: args.clone(), sub_invokes },
        }]);
        self.env.try_invoke_contract::<T, Error>(&self.contract, &Symbol::new(&self.env, name), args)
            .ok().and_then(Result::ok)
    }

    fn create(&self, goal: i128) -> u32 {
        self.call("create_campaign", (&self.creator, &self.token, goal, DEADLINE).into_val(&self.env),
                  &self.creator, &[]).expect("creator should be able to open the campaign")
    }

    fn pledge(&self, id: u32, contributor: &Address, amount: i128) -> Option<()> {
        self.call("pledge", (id, contributor, amount).into_val(&self.env), contributor, &[MockAuthInvoke {
            contract: &self.token,
            fn_name: "transfer",
            args: (contributor, &self.contract, amount).into_val(&self.env),
            sub_invokes: &[],
        }])
    }

    fn collect(&self, id: u32, signer: &Address) -> Option<()> {
        self.call("collect", (id,).into_val(&self.env), signer, &[])
    }

    fn refund(&self, id: u32, contributor: &Address, signer: &Address) -> Option<()> {
        self.call("claim_refund", (id, contributor).into_val(&self.env), signer, &[])
    }

    fn balance(&self, account: &Address) -> i128 {
        TokenClient::new(&self.env, &self.token).balance(account)
    }
}

#[test]
fn only_creator_collects_a_funded_campaign_once_after_the_deadline() {
    let f = Fixture::new();
    let id = f.create(60);
    assert_eq!(f.pledge(id, &f.alice, 35), Some(()), "first pledge should succeed");
    assert_eq!(f.pledge(id, &f.bob, 30), Some(()), "second pledge should succeed");
    assert_eq!((f.balance(&f.alice), f.balance(&f.bob), f.balance(&f.contract)), (65, 70, 65),
               "pledges must move actual token balances into escrow");
    assert_eq!(f.collect(id, &f.creator), None, "creator must wait until deadline");
    f.env.ledger().set_timestamp(DEADLINE);
    assert_eq!(f.pledge(id, &f.bob, 10), None, "pledging must stop at deadline");
    assert_eq!(f.refund(id, &f.alice, &f.alice), None, "funded campaigns cannot be refunded");
    assert_eq!(f.collect(id, &f.alice), None, "a contributor must not collect creator funds");
    assert_eq!((f.balance(&f.creator), f.balance(&f.contract)), (0, 65));
    assert_eq!(f.collect(id, &f.creator), Some(()));
    assert_eq!(f.collect(id, &f.creator), None, "duplicate collection must fail");
    assert_eq!((f.balance(&f.creator), f.balance(&f.contract)), (65, 0),
               "escrow should move the full amount to the creator exactly once");
}

#[test]
fn missed_goal_refunds_each_contributor_once_and_preserves_other_pledges() {
    let f = Fixture::new();
    let id = f.create(90);
    assert_eq!(f.pledge(id, &f.alice, 35), Some(()));
    assert_eq!(f.pledge(id, &f.bob, 20), Some(()));
    assert_eq!(f.refund(id, &f.alice, &f.alice), None, "refunds must wait until deadline");
    f.env.ledger().set_timestamp(DEADLINE);
    assert_eq!(f.collect(id, &f.creator), None, "creator cannot collect after missing the goal");
    assert_eq!(f.refund(id, &f.outsider, &f.outsider), None, "non-contributors get no refund");
    assert_eq!(f.refund(id, &f.alice, &f.outsider), None, "a different signer cannot claim Alice's refund");
    assert_eq!((f.balance(&f.alice), f.balance(&f.bob), f.balance(&f.contract)), (65, 80, 55));
    assert_eq!(f.refund(id, &f.alice, &f.alice), Some(()));
    assert_eq!(f.refund(id, &f.alice, &f.alice), None, "duplicate refund must fail");
    assert_eq!((f.balance(&f.alice), f.balance(&f.bob), f.balance(&f.contract)), (100, 80, 20));
    assert_eq!(f.refund(id, &f.bob, &f.bob), Some(()));
    assert_eq!((f.balance(&f.alice), f.balance(&f.bob), f.balance(&f.contract)), (100, 100, 0));
    assert_eq!((f.balance(&f.creator), f.balance(&f.outsider)), (0, 0));
}
