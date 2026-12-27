# ParaBank's own Dockerfile (source/Dockerfile) only handles the deploy half --
# it expects a prebuilt target/parabank.war to already exist, which the project's
# own README says is produced by `mvn clean install` run locally. That's not
# reproducible in CI/CD, so this wraps the real build in a Maven stage first and
# reuses the project's own Tomcat base/version for the deploy stage.
FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY source/pom.xml ./pom.xml
COPY source/src ./src
# Tests boot an embedded HSQLDB/ActiveMQ on fixed ports (see source/README.md,
# "Changing default ports") -- fine for local dev, but liable to hang/collide
# in an unattended container build, so the build-time test run is skipped here.
# Test execution still happens for real later, against the running container,
# via our own test suites.
#
# Must be `install`, not `package`: the antrun plugin that renames
# target/parabank-<version>.war to the plain target/parabank.war the deploy
# stage below expects is bound to the `install` phase (see pom.xml's
# "copy-parabank-war-for-deployment" execution), matching the project's own
# README instruction ("Build ... using Maven (`mvn clean install`)").
RUN mvn -q -Dmaven.test.skip=true clean install

FROM tomcat:11.0.30-jre25-temurin-noble
ARG TOMCAT_HOME=/usr/local/tomcat
USER root:root
COPY --from=build /src/target/parabank.war ${TOMCAT_HOME}/webapps/parabank.war
RUN apt-get update && \
    apt-get install -y --no-install-recommends unzip curl && \
    apt-get clean && rm -rf /var/lib/apt/lists/* && \
    unzip ${TOMCAT_HOME}/webapps/parabank.war -d ${TOMCAT_HOME}/webapps/parabank && \
    rm ${TOMCAT_HOME}/webapps/parabank.war

# Our own UI/feature overlay on top of upstream ParaBank (tracked in this
# repo, unlike docker/parabank/source/ which is the gitignored upstream
# clone) -- overwrites just the JSP/CSS/JS files the redesign touches.
COPY customizations/webapp/ ${TOMCAT_HOME}/webapps/parabank/

EXPOSE 8080 61616 9001
