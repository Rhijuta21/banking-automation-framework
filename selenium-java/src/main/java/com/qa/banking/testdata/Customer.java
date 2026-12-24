package com.qa.banking.testdata;

public record Customer(
        String firstName,
        String lastName,
        String street,
        String city,
        String state,
        String zipCode,
        String phoneNumber,
        String ssn,
        String username,
        String password
) {}
