#![no_std]
use soroban_sdk::{contract, contractimpl, contracttype, symbol_short, Env, String, Vec};

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct MessageRecord {
    pub message: String,
    pub amount: u32,
    pub recipient: String,
}

const HISTORY_KEY: soroban_sdk::Symbol = symbol_short!("HISTORY");

#[contract]
pub struct MemochainContract;

#[contractimpl]
impl MemochainContract {
    pub fn save_message(env: Env, message: String, amount: u32, recipient: String) {
        let mut history: Vec<MessageRecord> = env
            .storage()
            .instance()
            .get(&HISTORY_KEY)
            .unwrap_or_else(|| Vec::new(&env));

        history.push_back(MessageRecord { message, amount, recipient });

        env.storage().instance().set(&HISTORY_KEY, &history);
    }

    pub fn get_history(env: Env) -> Vec<MessageRecord> {
        env.storage()
            .instance()
            .get(&HISTORY_KEY)
            .unwrap_or_else(|| Vec::new(&env))
    }
}

mod test;
