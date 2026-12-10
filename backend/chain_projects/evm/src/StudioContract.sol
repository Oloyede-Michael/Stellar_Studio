// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

contract StudioContract {
    error AlreadyCheckedIn();

    mapping(address => bool) public checkedIn;
    uint256 public count;

    function checkIn() external {
        if (checkedIn[msg.sender]) revert AlreadyCheckedIn();
        checkedIn[msg.sender] = true;
        count++;
    }
}
