// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import {StudioContract} from "../src/StudioContract.sol";

contract StudioContractTest {
    function testOneCheckInPerGuest() public {
        StudioContract app = new StudioContract();
        app.checkIn();
        require(app.checkedIn(address(this)), "guest not recorded");
        try app.checkIn() { revert("duplicate accepted"); }
        catch (bytes memory reason) {
            require(bytes4(reason) == StudioContract.AlreadyCheckedIn.selector, "unexpected error");
        }
        require(app.count() == 1, "wrong guest count");
    }
}
