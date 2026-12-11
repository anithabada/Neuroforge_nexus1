package com.neuroforge.nexus.service;

import com.neuroforge.nexus.dto.Dtos.*;
import com.neuroforge.nexus.entity.Role;
import com.neuroforge.nexus.entity.RoleNames;
import com.neuroforge.nexus.entity.User;
import com.neuroforge.nexus.exception.ApiException;
import com.neuroforge.nexus.repository.RoleRepository;
import com.neuroforge.nexus.repository.UserRepository;
import com.neuroforge.nexus.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserRepository users;
    private final RoleRepository roles;
    private final PasswordEncoder encoder;
    private final JwtService jwt;

    /** Public self-registration ALWAYS creates a Developer. Only an Admin can change roles later. */
    @Transactional
    public UserDto register(RegisterRequest r) {
        if (!r.password().equals(r.confirmPassword())) {
            throw ApiException.badRequest("Passwords do not match");
        }
        String email = r.email().trim().toLowerCase();
        if (users.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("An account with this email already exists");
        }
        Role developer = roles.findByRoleName(RoleNames.DEVELOPER)
                .orElseThrow(() -> new IllegalStateException("Roles have not been initialised"));
        User u = new User();
        u.setFullName(r.fullName().trim());
        u.setEmail(email);
        u.setPassword(encoder.encode(r.password()));
        u.setRole(developer);
        u.setEnabled(true);
        return UserDto.from(users.save(u));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest r) {
        User u = users.findByEmailIgnoreCase(r.email().trim())
                .filter(found -> encoder.matches(r.password(), found.getPassword()))
                .orElseThrow(() -> ApiException.unauthorized("Invalid email or password"));
        if (!u.isEnabled()) {
            throw ApiException.forbidden("Your account has been deactivated. Please contact an administrator.");
        }
        return new AuthResponse(jwt.generate(u.getEmail(), u.getRole().getRoleName()), UserDto.from(u));
    }
}
