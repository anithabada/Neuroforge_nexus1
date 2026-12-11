package com.neuroforge.nexus.repository;

import com.neuroforge.nexus.entity.User;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCase(String email);

    long countByRoleRoleName(String roleName);

    List<User> findTop5ByOrderByCreatedAtDesc();

    List<User> findByRoleRoleNameInAndEnabledTrueOrderByFullNameAsc(Collection<String> roleNames);

    /** role = "" means "all roles"; q = "" means "no text filter". */
    @Query("select u from User u where (:role = '' or u.role.roleName = :role) "
            + "and (lower(u.fullName) like lower(concat('%', :q, '%')) or lower(u.email) like lower(concat('%', :q, '%')))")
    Page<User> search(@Param("q") String q, @Param("role") String role, Pageable pageable);
}
