package com.neuroforge.nexus.entity;

import java.util.List;

/** The five fixed roles of the platform. */
public final class RoleNames {
    public static final String ADMIN = "ROLE_ADMIN";
    public static final String PROJECT_MANAGER = "ROLE_PROJECT_MANAGER";
    public static final String DEVELOPER = "ROLE_DEVELOPER";
    public static final String TESTER = "ROLE_TESTER";
    public static final String DEVOPS_ENGINEER = "ROLE_DEVOPS_ENGINEER";

    public static final List<String> ALL = List.of(ADMIN, PROJECT_MANAGER, DEVELOPER, TESTER, DEVOPS_ENGINEER);
    /** Roles that can be assigned to a project as team members. */
    public static final List<String> MEMBER_ROLES = List.of(DEVELOPER, TESTER, DEVOPS_ENGINEER);

    private RoleNames() {}
}
