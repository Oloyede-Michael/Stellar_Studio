#![no_std]

use soroban_sdk::{contract, contractimpl, contracttype, Address, BytesN, Env};

#[contracttype]
enum Key {
    Owner,
    Digest,
}

#[contract]
pub struct DigestRegistry;

#[contractimpl]
impl DigestRegistry {
    pub fn __constructor(env: Env, owner: Address) {
        env.storage().instance().set(&Key::Owner, &owner);
    }

    pub fn set_digest(env: Env, digest: BytesN<32>) {
        let owner: Address = env.storage().instance().get(&Key::Owner).unwrap();
        owner.require_auth();
        env.storage().instance().set(&Key::Digest, &digest);
    }

    pub fn get_digest(env: Env) -> Option<BytesN<32>> {
        env.storage().instance().get(&Key::Digest)
    }
}

#[cfg(test)]
mod test;
