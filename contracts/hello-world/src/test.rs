#![cfg(test)]

use super::*;
use soroban_sdk::{Env, String, vec};

#[test]
fn test() {
    let env = Env::default();
    let contract_id = env.register(MemochainContract, ());
    let client = MemochainContractClient::new(&env, &contract_id);

    // Initial history should be empty
    let init_history = client.get_history();
    assert_eq!(init_history.len(), 0);

    // Save a message
    client.save_message(
        &String::from_str(&env, "Hello!"),
        &10,
        &String::from_str(&env, "GDXC...123")
    );

    // Check history
    let history = client.get_history();
    assert_eq!(history.len(), 1);
    
    let record = history.get(0).unwrap();
    assert_eq!(record.message, String::from_str(&env, "Hello!"));
    assert_eq!(record.amount, 10);
    assert_eq!(record.recipient, String::from_str(&env, "GDXC...123"));
    
    // Save another message
    client.save_message(
        &String::from_str(&env, "Second msg"),
        &5,
        &String::from_str(&env, "GABC...456")
    );
    
    let history2 = client.get_history();
    assert_eq!(history2.len(), 2);
    
    let record2 = history2.get(1).unwrap();
    assert_eq!(record2.message, String::from_str(&env, "Second msg"));
    assert_eq!(record2.amount, 5);
    assert_eq!(record2.recipient, String::from_str(&env, "GABC...456"));
}
