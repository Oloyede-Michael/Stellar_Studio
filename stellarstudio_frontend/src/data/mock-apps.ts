import { GeneratedApp } from "@/types";

export const appPresets: Record<string, GeneratedApp> = {
  membership: {
    id: "app_orbit_9281",
    type: "membership",
    title: "The Inner Orbit Membership",
    tagline: "Exclusive monthly research dispatches & private builder forum",
    description: "Support independent protocol research. Unlocks verified Discord access, bi-weekly Soroban architecture reviews, and raw research datasets.",
    asset: "USDC (Circle)",
    amount: 15.0,
    billingType: "monthly",
    contractId: "CA7K9Y4M2Z8Q5D1P0X9A4B3C2D1E0F9A8B7C6D5E",
    contractName: "MembershipSubscriptionVault",
    functionName: "subscribe",
    functionArgs: '{"tier_id": 1, "subscriber": "CB82...E4A2", "amount": 150000000}',
    simulationExplanation: "Transfers 15.00 USDC from your wallet and activates Gold Membership on Stellar Testnet.",
    shareableUrl: "https://stellarstudio.app/app/orbit-membership",
    contractCodeSnippet: `// Soroban Rust Contract: MembershipSubscriptionVault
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
  },
  checkout: {
    id: "app_sdk_4412",
    type: "checkout",
    title: "Stellar Developer Kit (SDK) Pro",
    tagline: "Production-ready smart contract templates & React hooks",
    description: "Instant access to audited Soroban templates, local test harness scripts, and passkey authentication primitives for modern web apps.",
    asset: "USDC (Circle)",
    amount: 49.0,
    billingType: "one-time",
    contractId: "CD3X8L1N9P5V2K7R0A1B2C3D4E5F6A7B8C9D0E1F",
    contractName: "DigitalProductCheckout",
    functionName: "checkout",
    functionArgs: '{"item_id": "sdk-pro", "buyer": "CB82...E4A2", "amount": 490000000}',
    simulationExplanation: "Transfers 49.00 USDC from your wallet and issues an encrypted instant license credential.",
    shareableUrl: "https://stellarstudio.app/app/stellar-sdk-pro",
    contractCodeSnippet: `// Soroban Rust Contract: DigitalProductCheckout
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
  },
  split: {
    id: "app_split_7730",
    type: "split",
    title: "Team Revenue Splitter",
    tagline: "Atomic multi-party royalty & earnings distribution",
    description: "Zero-lag automated disbursement protocol. Directs 50% to Engineering, 30% to Design, and 20% to Community Treasury upon each incoming payment.",
    asset: "USDC (Circle)",
    amount: 100.0,
    billingType: "per-split",
    contractId: "CB9W2R7K4M1Y8X3Z5Q0A1B2C3D4E5F6A7B8C9D0E",
    contractName: "AtomicRevenueSplitter",
    functionName: "distribute_split",
    functionArgs: '{"total_amount": 1000000000, "recipients_count": 3}',
    simulationExplanation: "Transfers 100.00 USDC from your wallet and executes instant 3-way atomic disbursement via Soroban.",
    shareableUrl: "https://stellarstudio.app/app/team-split",
    contractCodeSnippet: `// Soroban Rust Contract: AtomicRevenueSplitter
#![no_std]
use soroban_sdk::{contract, contractimpl, Address, Env, Vec, token};

#[contract]
pub struct AtomicRevenueSplitter;

#[contractimpl]
impl AtomicRevenueSplitter {
    pub fn distribute_split(env: Env, payer: Address, amount: i128) {
        payer.require_auth();
        let usdc = token::Client::new(&env, &get_usdc_address(&env));
        // Atomic split allocations: 50%, 30%, 20%
        usdc.transfer(&payer, &get_dev_wallet(&env), &(amount * 50 / 100));
        usdc.transfer(&payer, &get_design_wallet(&env), &(amount * 30 / 100));
        usdc.transfer(&payer, &get_treasury(&env), &(amount * 20 / 100));
    }
}`,
  },
};
