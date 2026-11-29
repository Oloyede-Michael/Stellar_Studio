#![no_std]
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, Address, Env};

#[contracttype]
enum Key {
    Count(Address),
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum CounterError {
    Overflow = 1,
}

#[contract]
pub struct AccountCounter;

#[contractimpl]
impl AccountCounter {
    pub fn get(env: Env, account: Address) -> u32 {
        env.storage().persistent().get(&Key::Count(account)).unwrap_or(0)
    }

    pub fn increment(env: Env, account: Address) -> Result<u32, CounterError> {
        account.require_auth();
        let key = Key::Count(account);
        let old: u32 = env.storage().persistent().get(&key).unwrap_or(0);
        let next = old.checked_add(1).ok_or(CounterError::Overflow)?;
        env.storage().persistent().set(&key, &next);
        Ok(next)
    }
}

#[cfg(test)]
mod test;
