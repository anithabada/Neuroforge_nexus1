package com.neuroforge.nexus.controller;

import com.neuroforge.nexus.dto.Dtos.*;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.service.ProfileService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/profile")
@RequiredArgsConstructor
public class ProfileController {
    private final ProfileService service;

    @GetMapping
    public UserDto get(@AuthenticationPrincipal User actor) { return service.get(actor); }

    @PutMapping
    public UserDto update(@AuthenticationPrincipal User actor, @Valid @RequestBody ProfileRequest request) {
        return service.update(actor, request);
    }
}
