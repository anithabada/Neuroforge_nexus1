package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.*;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional
public class ProfileService {
    private final UserRepository users;
    private final PasswordEncoder encoder;

    @Transactional(readOnly = true)
    public UserDto get(User actor) {
        return UserDto.from(load(actor));
    }

    public UserDto update(User actor, ProfileRequest r) {
        User u = load(actor);
        u.setFullName(r.fullName().trim());
        if (r.newPassword() != null && !r.newPassword().isBlank()) {
            if (r.currentPassword() == null || !encoder.matches(r.currentPassword(), u.getPassword())) {
                throw ApiException.badRequest("Current password is incorrect");
            }
            u.setPassword(encoder.encode(r.newPassword()));
        }
        return UserDto.from(users.save(u));
    }

    private User load(User actor) {
        return users.findById(actor.getId()).orElseThrow(() -> ApiException.notFound("User not found"));
    }
}
