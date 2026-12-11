package com.neuroforge.nexus.repository;

import com.neuroforge.nexus.entity.ProjectMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ProjectMemberRepository extends JpaRepository<ProjectMember, Long> {
    List<ProjectMember> findByProjectId(Long projectId);

    boolean existsByProjectIdAndUserId(Long projectId, Long userId);

    void deleteByProjectIdAndUserId(Long projectId, Long userId);

    void deleteByProjectId(Long projectId);

    void deleteByUserId(Long userId);

    @Query("select count(distinct m.user.id) from ProjectMember m where m.project.manager.id = :managerId")
    long countDistinctMembersForManager(@Param("managerId") Long managerId);
}
