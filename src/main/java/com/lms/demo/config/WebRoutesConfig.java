package com.lms.demo.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebRoutesConfig implements WebMvcConfigurer {
    @Override
    public void addViewControllers(ViewControllerRegistry registry) {
        for (String route : new String[]{"/", "/login", "/register", "/catalog", "/reservations"}) {
            registry.addViewController(route).setViewName("forward:/index.html");
        }
        registry.addRedirectViewController("/Login", "/login");
        registry.addRedirectViewController("/Register", "/register");
        registry.addRedirectViewController("/search", "/catalog");
        registry.addRedirectViewController("/views/search.html", "/catalog");
        registry.addRedirectViewController("/views/register.html", "/register");
    }
}
