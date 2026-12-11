package com.neuroforge.nexus.entity;

import java.util.List;
import java.util.Set;

/** The one estimation scale used by the API, the database checks and the Angular forms. */
public final class StoryPoints {
    public static final List<Integer> SCALE = List.of(0, 1, 2, 3, 5, 8, 13);
    public static final Set<Integer> ALLOWED = Set.copyOf(SCALE);

    private StoryPoints() {}
}
