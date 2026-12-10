use super::*;

#[test]
fn only_a_signing_guest_can_check_in_once() {
    let program = Pubkey::new_unique();
    let guest = Pubkey::new_unique();
    let (record_key, _) = Pubkey::find_program_address(&[b"guest", guest.as_ref()], &program);
    let mut guest_lamports = 0;
    let mut record_lamports = 0;
    let mut system_lamports = 0;
    let mut state = [0];
    let mut accounts = [
        AccountInfo::new(&guest, false, true, &mut guest_lamports, &mut [], &system_program::ID, false, 0),
        AccountInfo::new(&record_key, false, true, &mut record_lamports, &mut state, &program, false, 0),
        AccountInfo::new(&system_program::ID, false, false, &mut system_lamports, &mut [], &system_program::ID, true, 0),
    ];
    assert_eq!(process_instruction(&program, &accounts, &[0]), Err(ProgramError::MissingRequiredSignature));
    assert_eq!(accounts[1].try_borrow_data().unwrap()[0], 0);
    accounts[0].is_signer = true;
    assert!(process_instruction(&program, &accounts, &[0]).is_ok());
    assert_eq!(accounts[1].try_borrow_data().unwrap()[0], 1);
    assert_eq!(process_instruction(&program, &accounts, &[0]), Err(ProgramError::AccountAlreadyInitialized));
}
