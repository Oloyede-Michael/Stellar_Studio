import { AppTemplateType } from "@/types/studio";

export const contractCodeSnippets: Record<AppTemplateType, string> = {
  membership: `// Soroban Rust Contract: MembershipSubscriptionVault
#![no_std]
use soroban_sdk::{contract, contractimpl, Address, Env, token};

#[contract]
pub struct MembershipSubscriptionVault;

#[contractimpl]
impl MembershipSubscriptionVault {
    pub fn subscribe(env: Env, subscriber: Address, tier_id: u32, amount: i128) {
        subscriber.require_auth();
        let usdc_client = token::Client::new(&env, &get_usdc_address(&env));
        usdc_client.transfer(&subscriber, &env.current_contract_address(), &amount);
        record_active_member(&env, &subscriber, tier_id);
    }
}`,
  checkout: `// Soroban Rust Contract: DigitalProductCheckout
#![no_std]
use soroban_sdk::{contract, contractimpl, Address, Env, String, token};

#[contract]
pub struct DigitalProductCheckout;

#[contractimpl]
impl DigitalProductCheckout {
    pub fn checkout(env: Env, buyer: Address, item_id: String, amount: i128) {
        buyer.require_auth();
        let usdc_client = token::Client::new(&env, &get_usdc_address(&env));
        usdc_client.transfer(&buyer, &env.current_contract_address(), &amount);
        mint_license_credential(&env, &buyer, &item_id);
    }
}`,
  split: `// Soroban Rust Contract: AtomicRevenueSplitter
#![no_std]
use soroban_sdk::{contract, contractimpl, Address, Env, token};

#[contract]
pub struct AtomicRevenueSplitter;

#[contractimpl]
impl AtomicRevenueSplitter {
    pub fn distribute_split(env: Env, payer: Address, amount: i128) {
        payer.require_auth();
        let usdc = token::Client::new(&env, &get_usdc_address(&env));
        usdc.transfer(&payer, &get_dev_wallet(&env), &(amount * 50 / 100));
        usdc.transfer(&payer, &get_design_wallet(&env), &(amount * 30 / 100));
        usdc.transfer(&payer, &get_treasury(&env), &(amount * 20 / 100));
    }
}`,
};
