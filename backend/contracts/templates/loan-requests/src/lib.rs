#![no_std]
use soroban_sdk::{contract, contracterror, contractimpl, contracttype, token::TokenClient, Address, Env};

#[contracttype]
enum Key {
    Owner,
    Token,
    NextId,
    Request(u32),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct LoanRequest {
    pub borrower: Address,
    pub amount: i128,
    pub paid: bool,
}

#[contracterror]
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum LoanError {
    InvalidAmount = 1,
    UnknownRequest = 2,
    AlreadyPaid = 3,
    IdExhausted = 4,
}

#[contract]
pub struct LoanRequests;

#[contractimpl]
impl LoanRequests {
    pub fn __constructor(env: Env, owner: Address, token: Address) {
        env.storage().instance().set(&Key::Owner, &owner);
        env.storage().instance().set(&Key::Token, &token);
    }

    pub fn request(env: Env, borrower: Address, amount: i128) -> Result<u32, LoanError> {
        borrower.require_auth();
        if amount <= 0 {
            return Err(LoanError::InvalidAmount);
        }
        let storage = env.storage().instance();
        let id: u32 = storage.get(&Key::NextId).unwrap_or(1);
        storage.set(&Key::NextId, &id.checked_add(1).ok_or(LoanError::IdExhausted)?);
        env.storage().persistent().set(&Key::Request(id), &LoanRequest {
            borrower, amount, paid: false,
        });
        Ok(id)
    }

    pub fn get_request(env: Env, id: u32) -> Option<LoanRequest> {
        env.storage().persistent().get(&Key::Request(id))
    }

    pub fn disburse(env: Env, id: u32) -> Result<(), LoanError> {
        let owner: Address = env.storage().instance().get(&Key::Owner).unwrap();
        owner.require_auth();
        let key = Key::Request(id);
        let storage = env.storage().persistent();
        let mut loan: LoanRequest = storage.get(&key).ok_or(LoanError::UnknownRequest)?;
        if loan.paid {
            return Err(LoanError::AlreadyPaid);
        }
        loan.paid = true;
        storage.set(&key, &loan);
        let token: Address = env.storage().instance().get(&Key::Token).unwrap();
        TokenClient::new(&env, &token).transfer(&owner, &loan.borrower, &loan.amount);
        Ok(())
    }
}

#[cfg(test)]
mod test;
