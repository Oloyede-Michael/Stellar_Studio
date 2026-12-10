#![allow(unexpected_cfgs)]

use solana_program::{
    account_info::{next_account_info, AccountInfo}, entrypoint, entrypoint::ProgramResult,
    program::invoke_signed, program_error::ProgramError, pubkey::Pubkey, rent::Rent,
    system_instruction, system_program, sysvar::Sysvar,
};

entrypoint!(process_instruction);

/// Record a signed check-in in the guest's program-derived record account.
pub fn process_instruction(program: &Pubkey, accounts: &[AccountInfo], data: &[u8]) -> ProgramResult {
    if data != [0] {
        return Err(ProgramError::InvalidInstructionData);
    }
    let accounts = &mut accounts.iter();
    let guest = next_account_info(accounts)?;
    let record = next_account_info(accounts)?;
    let system = next_account_info(accounts)?;
    if !guest.is_signer {
        return Err(ProgramError::MissingRequiredSignature);
    }
    let seeds = &[b"guest", guest.key.as_ref()];
    let (expected, bump) = Pubkey::find_program_address(seeds, program);
    if record.key != &expected || !record.is_writable || system.key != &system_program::ID {
        return Err(ProgramError::InvalidAccountData);
    }
    if record.owner == &system_program::ID && record.data_is_empty() {
        let rent = Rent::get()?.minimum_balance(1);
        let record_signer = &[seeds[0], seeds[1], &[bump]];
        if record.lamports() == 0 {
            invoke_signed(&system_instruction::create_account(guest.key, record.key, rent, 1, program),
                &[guest.clone(), record.clone(), system.clone()], &[record_signer])?;
        } else {
            // A third party can send lamports to a PDA before it is initialized.
            let top_up = rent.saturating_sub(record.lamports());
            if top_up > 0 {
                solana_program::program::invoke(&system_instruction::transfer(guest.key, record.key, top_up),
                    &[guest.clone(), record.clone(), system.clone()])?;
            }
            invoke_signed(&system_instruction::allocate(record.key, 1), &[record.clone(), system.clone()], &[record_signer])?;
            invoke_signed(&system_instruction::assign(record.key, program), &[record.clone(), system.clone()], &[record_signer])?;
        }
    }
    if record.owner != program {
        return Err(ProgramError::IncorrectProgramId);
    }
    mark_guest(&mut record.try_borrow_mut_data()?)
}

fn mark_guest(record: &mut [u8]) -> ProgramResult {
    match record {
        [flag @ 0] => { *flag = 1; Ok(()) }
        [1] => Err(ProgramError::AccountAlreadyInitialized),
        _ => Err(ProgramError::InvalidAccountData),
    }
}

#[cfg(test)]
mod tests;
