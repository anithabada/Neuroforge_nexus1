
package com.neuroforge.nexus;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.RedisStandaloneConfiguration;
import org.springframework.data.redis.connection.lettuce.LettuceConnectionFactory;
import org.springframework.data.redis.core.StringRedisTemplate;

import static org.junit.jupiter.api.Assertions.assertEquals;

class RedisConnectionTest {

    @Test
    void connectsAndReadsAndWrites() {

        LettuceConnectionFactory factory =
                new LettuceConnectionFactory(
                        new RedisStandaloneConfiguration("localhost", 6379));

        factory.afterPropertiesSet();

        try {
            StringRedisTemplate redis = new StringRedisTemplate(factory);
            redis.afterPropertiesSet();

            String key = "neuroforge:integration-test";

            redis.opsForValue().set(key, "connected");

            assertEquals("connected", redis.opsForValue().get(key));

            redis.delete(key);

        } finally {
            factory.destroy();
        }
    }
}
