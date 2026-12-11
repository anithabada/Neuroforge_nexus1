package com.neuroforge.nexus.repository;

import com.neuroforge.nexus.entity.Priority;
import com.neuroforge.nexus.entity.Task;
import com.neuroforge.nexus.entity.TaskStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.List;

public interface TaskRepository extends JpaRepository<Task, Long> {

    String ACCESS = "(:admin = true or t.project.manager.id = :uid "
            + "or t.project.id in (select m.project.id from ProjectMember m where m.user.id = :uid))";

    /** Every id filter uses 0 for "not filtered"; q = "" for no text filter. */
    @Query("select t from Task t where " + ACCESS
            + " and (:projectId = 0L or t.project.id = :projectId)"
            + " and (:sprintId = 0L or t.sprint.id = :sprintId)"
            + " and (:assigneeId = 0L or t.assignee.id = :assigneeId)"
            + " and (:statusFilter = false or t.status = :status)"
            + " and (:priorityFilter = false or t.priority = :priority)"
            + " and lower(t.title) like lower(concat('%', :q, '%'))")
    Page<Task> search(@Param("admin") boolean admin, @Param("uid") Long uid,
                      @Param("projectId") Long projectId, @Param("sprintId") Long sprintId,
                      @Param("assigneeId") Long assigneeId,
                      @Param("statusFilter") boolean statusFilter, @Param("status") TaskStatus status,
                      @Param("priorityFilter") boolean priorityFilter, @Param("priority") Priority priority,
                      @Param("q") String q, Pageable pageable);

    List<Task> findBySprintId(Long sprintId);

    List<Task> findByProjectId(Long projectId);

    boolean existsBySprintId(Long sprintId);

    long countBySprintId(Long sprintId);

    /** Used when a member leaves a project: their tasks there become unassigned (still To Do / In Progress / Done). */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update Task t set t.assignee = null, t.updatedAt = :now where t.assignee.id = :uid and t.project.id = :pid")
    int unassignInProject(@Param("uid") Long uid, @Param("pid") Long pid, @Param("now") LocalDateTime now);

    /** Used when a user's role changes to one that cannot hold tasks. */
    @Modifying(clearAutomatically = true, flushAutomatically = true)
    @Query("update Task t set t.assignee = null, t.updatedAt = :now where t.assignee.id = :uid")
    int unassignEverywhere(@Param("uid") Long uid, @Param("now") LocalDateTime now);
}
